# Quyết định thiết kế
React SPA → proxy cùng origin /api/v1 → Express (Zod, cookie và CSRF) → services → repositories SQL Server. Dùng schema C, bổ sung migration cho K và nghiệp vụ mở rộng. Mỗi lệnh thay đổi tồn kho lấy khóa transaction chung theo khách sạn trước khóa loại phòng và ràng buộc duy nhất phòng–đêm. Đổi thông lượng ghi lấy thứ tự khóa xác định. Thư gửi sau commit. Giá và chính sách lưu theo đơn.
Phụ lục A ưu tiên hơn đề xuất nhiều phòng. Một đơn một phòng. K loại bỏ thanh toán thật và yêu cầu khóa ngoài khi chạy local. Windows dùng Express có sẵn qua Windows Authentication, Linux dùng mssql/Tedious qua TCP. Tách tên DB và bí mật theo môi trường. Rủi ro cần thử gồm phiên bị thu hồi, truy cập chéo, tiền đến muộn và hai yêu cầu cùng phòng cuối.

## Luồng và thành phần

```mermaid
flowchart LR
  Guest[Khách] --> UI[React + Vite]
  Staff[Lễ tân và buồng phòng] --> UI
  Admin[Quản trị] --> UI
  UI -->|Vite proxy hoặc Vercel rewrite| API[Express /api/v1]
  API --> A[Auth + sessions]
  API --> B[Inventory + finance]
  API --> C[Staff + admin + reports]
  A --> SQL[(SQL Server)]
  B --> SQL
  C --> SQL
  SQL --> Jobs[Expiry, no-show, mail, reconcile]
  Jobs --> Mail[Console local hoặc SMTP]
  A --> Google[Google OIDC khi bật]
```

```mermaid
erDiagram
  users ||--|| user_roles : role
  users ||--o{ sessions : signs_in
  users ||--o{ auth_challenges : verifies
  users ||--o{ oauth_identities : links
  users o|--o{ bookings : owns
  room_types ||--o{ rooms : classifies
  room_types ||--o{ price_rules : prices
  rooms ||--o{ room_blocks : maintenance
  rooms ||--o{ staff_room_assignments : houses
  rooms ||--o{ housekeeping_tasks : cleans
  bookings ||--|| booking_items : reserves
  rooms ||--o{ booking_items : assigned
  booking_items ||--o{ room_nights : occupies
  booking_items ||--o{ booking_nightly_rates : snapshots
  bookings ||--o{ payments : collects
  payments ||--o{ refunds : returns
  payments ||--o{ payment_events : records
  bookings ||--o{ booking_services : adds
  bookings ||--o| reviews : receives
  shifts ||--o{ cash_movements : reconciles
```

Các cột và kiểu dữ liệu vật lý được xác định trong migrations 001–006. room_nights lưu các đêm chiếm chỗ, booking_nightly_rates lưu giá theo đêm. booking_changes lưu lịch và giá trước thay đổi. booking_status_history ghi diễn biến của đơn. refunded_at và paid_at dùng để lọc kỳ tài chính. Cột voucher của bookings giữ lượt theo trạng thái và hạn. Không tính đơn hủy hoặc hết giữ.

```mermaid
sequenceDiagram
  actor U as Người đặt
  participant W as React
  participant A as API
  participant D as SQL
  U->>W: Chọn ngày, hạng phòng
  W->>A: GET availability, POST quotes
  A-->>W: Giá, lịch từng đêm, version
  W->>A: POST bookings + Idempotency-Key
  A->>D: BEGIN, applock, kiểm hạn, định giá lại
  alt Giá sai hoặc thiếu phòng
    D-->>A: ROLLBACK
    A-->>W: 409
  else Có phòng suốt kỳ
    A->>D: Lưu đơn, đêm, audit, outbox và COMMIT
    A-->>W: Mã đơn và hạn
    W->>A: POST payments, chọn kịch bản
    A->>A: Ký và kiểm sự kiện nội bộ
    A->>D: Khóa, kiểm replay, ghi tiền và trạng thái
    W->>A: GET payments theo ID
    A-->>W: Trạng thái thực từ SQL
  end
```

```mermaid
stateDiagram-v2
  [*] --> PENDING_PAYMENT: web
  [*] --> CONFIRMED: quầy
  PENDING_PAYMENT --> EXPIRED: hết 15 phút
  PENDING_PAYMENT --> CONFIRMED: thanh toán hợp lệ
  PENDING_PAYMENT --> CANCELLED
  EXPIRED --> CONFIRMED: tiền muộn và còn chỗ
  CONFIRMED --> CANCELLED
  CONFIRMED --> CHECKED_IN: đúng ngày, sạch và đối chiếu
  CONFIRMED --> NO_SHOW
  CHECKED_IN --> COMPLETED: đã thu đủ
```

Không khôi phục đơn CANCELLED. Khoản đến muộn khi hết chỗ hoặc khoản dư tạo REQUESTED. Admin duyệt sang SUCCEEDED trong cùng transaction hoặc REJECTED có lý do. Giao dịch PENDING có thể sang FAILED khi người thử hủy riêng thanh toán. Chỉ hết giữ mới EXPIRED. Sau trả phòng, DIRTY → CLEANING → CLEAN → INSPECTED.

## Bản đồ màn hình

Khách xem trang chủ → tìm phòng → xem chi tiết và lịch → đăng nhập hoặc tạo tài khoản và xác minh → nhập liên hệ → xác nhận giá → giữ phòng → thanh toán → phiếu, đổi hoặc hủy và đánh giá. Lễ tân dùng bảng ngày, đơn, sơ đồ và ca. Buồng phòng dùng sơ đồ tầng và ca. Quản trị có thanh điều hướng riêng cho danh mục, nghiệp vụ, chính sách và báo cáo. Chi tiết phân quyền và ca kiểm thử thiết kế ở SPEC.md mục 2, 10, 14 và K.7.

## Xác minh tài khoản và Google

```mermaid
sequenceDiagram
  actor U as Người dùng
  participant B as Trình duyệt
  participant A as Express
  participant D as SQL
  participant G as Google
  U->>B: Tiếp tục với Google
  B->>A: GET auth/google/start
  A->>D: Lưu hash state và cookie, nonce, verifier
  A-->>B: Chuyển hướng authorization code và PKCE
  B->>G: Đồng ý
  G-->>A: Callback qua browser
  A->>D: Tiêu thụ state một lần trong 10 phút
  A->>G: Đổi code và kiểm token với JWKS
  A->>D: Tìm danh tính từ sub
  alt Email trùng, chưa liên kết
    A-->>B: Đăng nhập nội bộ và xác thực lại
  else Tài khoản mới
    A-->>B: Cookie phiên và hoàn thiện hồ sơ
  else Khách hiện hữu đang hoạt động
    A-->>B: Cookie phiên và trang chủ
  end
```

```mermaid
flowchart TD
 Register[Đăng ký] --> Valid{Hợp lệ và chưa trùng}
 Valid -->|Có| Hash[Argon2id và lưu đồng ý]
 Valid -->|Không| Input[Nhập lại thông tin]
 Hash --> Code[Gửi OTP và lưu HMAC]
 Reset[Quên mật khẩu] --> Code
 Code --> Ok{Mã hợp lệ đúng mục đích}
 Ok -->|Không| Retry[Giới hạn thử và gửi lại]
 Ok -->|Xác minh| Verified[Cho phép đặt phòng]
 Ok -->|Khôi phục| Grant[Quyền đặt lại một lần]
 Grant --> Revoke[Đổi mật khẩu và thu hồi phiên]
```
