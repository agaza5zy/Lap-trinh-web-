# VNHotel — Hệ thống quản lý và đặt phòng khách sạn

**Phiên bản 1.1.0 — mã nguồn MVP đã đối chiếu hồ sơ thiết kế, có luồng đặt phòng thực thi được.** Mẫu dữ liệu mang tên MerPerle Dalat Hotel, không phải hệ thống chính thức của khách sạn. Số phòng, giá, hình ảnh tạo riêng và các thông tin vận hành là dữ liệu mô phỏng.

## 1. Chạy ngay trên Windows (không phải cài thư viện npm)

1. Giải nén toàn bộ ZIP vào một thư mục trên máy tính.
2. Cài Node.js 22.13 trở lên (khuyến nghị Node.js LTS mới). Kiểm tra bằng `node -v`.
3. Mở thư mục `VNHotel_Source`, bấm đúp `START_DEMO.cmd` hoặc mở terminal ngay trong thư mục, chạy:

   ```powershell
   npm run demo
   ```

4. Mở **http://127.0.0.1:3000** bằng trình duyệt. Nếu Windows hỏi về firewall, không cần mở cổng ra Internet. Không đóng terminal trong khi sử dụng.

Chế độ này dùng Node.js HTTP, SQLite tích hợp sẵn, HTML/CSS/ES modules và API nghiệp vụ chung với bản React. Dữ liệu lưu trong `.data/vnhotel.sqlite`. Bản React có thêm các bộ lọc, chỉnh sửa metadata khách sạn/phòng, đổi email bằng OTP, no-show và ghi sự cố. Đây là giao diện demo gọn; toàn bộ giao diện React nằm trong `frontend/src`. Demo không dùng cổng thanh toán thật.

### Tài khoản thử nghiệm

| Username | Mật khẩu | Vai trò |
|---|---|---|
| customer | DemoVNHotel!2027 | Khách hàng |
| manager | DemoVNHotel!2027 | Quản lý khách sạn |
| staff | DemoVNHotel!2027 | Lễ tân |
| admin | DemoVNHotel!2027 | Super Admin |

Tài khoản có email giả `username@example.invalid`, chỉ dành cho local. Mã OTP hiển thị trên màn hình khi demo; không có email thật. Không sử dụng mật khẩu demo trên hệ thống đưa lên Internet.

## 2. Chạy ứng dụng React + Express đúng công nghệ đã yêu cầu

```powershell
# Tại VNHotel_Source
npm install
npm run dev
```

- Frontend React + Vite + React Router: http://127.0.0.1:5173
- Backend Node.js + Express: http://127.0.0.1:3000/api/v1/health
- Mặc định dùng SQLite với dữ liệu mẫu. Không cần tạo database thủ công cho chế độ này.
- Tạo `.env` bằng `Copy-Item .env.example .env` nếu muốn thay cấu hình.

Build frontend: `npm run build`. Sau khi build, `npm start` Express phục vụ cả frontend đã build lẫn API. Cấu hình có thể dùng chung một origin để tránh cookie cross-site. `npm run dev:api` và `npm run dev:web` cũng có thể chạy ở hai terminal riêng.

### Cấu trúc

```text
VNHotel_Source/
  frontend/
    src/                 React: khách hàng, cổng quản trị, CSS, API client
    public/              Hình ảnh minh họa tạo riêng
    demo/                Bản HTML/CSS/JS chạy ngay không cần npm install
    vercel.json          Cấu hình định tuyến frontend
  backend/
    src/                 Express, API, xác thực, đặt phòng, quản trị, DB adapters
    test/                Kiểm thử nghiệp vụ tự động
  database/
    01_schema.sql        DDL SQL Server 2022
    02_seed.sql          Dữ liệu mẫu 400 phòng và quyền hệ thống
    03_booking_transactions.sql  Stored procedures tham khảo thiết kế
    sqlite_schema.sql    Schema tương thích local demo
  docs/                  SRS, kiến trúc, OpenAPI, kiểm thử
    design-submitted/   16 tệp thiết kế gốc đã xác minh (UML/ERD, wireframe, SQL)
    TRACEABILITY.md    Ma trận đối chiếu, kết quả và giới hạn
  scripts/               Khởi chạy và chuyển schema
  .env.example           Cấu hình mẫu, không có thông tin bí mật
```

## 3. Phân bổ 400 phòng

| Loại phòng | Số lượng | Sức chứa mẫu/phòng | Bán công khai | Giá cơ bản mẫu/đêm |
|---|---:|---:|---|---|
| Đơn tiêu chuẩn | 150 | 1 người lớn | Có | Xem bảng giá được seed |
| Đơn cao cấp | 50 | 1 người lớn | Có | Xem bảng giá được seed |
| Phòng đôi | 180 | 2 người lớn | Có | Xem bảng giá được seed |
| Phòng nhân viên | 20 | 1 người | Không | Không có giá bán |
| **Tổng** | **400** | | **380 phòng kinh doanh, 20 nội bộ** | |

Tồn kho được quản lý theo loại phòng và từng ngày ở. Ngày trả phòng không tính một đêm lưu trú. Bảng giá mẫu tạo 365 ngày, không giả vờ có giá ngoài khoảng đã thiết lập. Phòng nội bộ không xuất hiện khi tìm hoặc đặt phòng. Lễ tân gán phòng vật lý khi check-in.

## 4. Các luồng thực thi

- Khách hàng: tìm khách sạn, xem loại phòng và giá, đăng ký và xác minh OTP, đăng nhập, đặt lại mật khẩu, báo giá phòng, giữ tồn 15 phút, thanh toán Mock Sandbox, xem đơn, hủy/hoàn tiền; đánh giá sau khi hoàn thành lưu trú, mục yêu thích, thông báo, hồ sơ và gửi hồ sơ đăng ký đối tác (React).
- Quản lý: kiểm tra thống kê 400 phòng, các loại phòng vật lý, gói giá và tồn, sửa giá theo ngày, chặn/giải phóng số lượng, nhân viên, phân phòng nội bộ, khuyến mãi và hồ sơ khách sạn, công khai khách sạn sau duyệt.
- Lễ tân: xem đơn trong khách sạn được phân công, gán phòng đủ số lượng và đúng loại, nhận/trả phòng, ghi nhận sự cố, trạng thái dọn phòng.
- Super Admin: xét duyệt đối tác, phạm vi khách sạn, tài khoản và quyền, giao dịch, hoàn tiền mock, đánh giá, báo cáo và nhật ký.

Luồng thử nhanh: đăng nhập customer → chọn phòng với ngày hôm nay → giữ phòng → tạo giao dịch MOCK → mô phỏng thành công → đăng xuất → đăng nhập staff → mở lưu trú → nhận phòng → trả phòng. Quản lý đăng nhập xem thống kê và tồn. Nếu chọn ngày tương lai, check-in bị chặn tới ngày nhận.

## 5. SQL Server 2022

1. Cài SQL Server Developer/Express và SSMS; tạo database mới `VNHotel_Dev` (không dùng database đang vận hành).
2. Trong SSMS chọn database đó và chạy `database/01_schema.sql`, tiếp theo `database/02_seed.sql` một lần (dữ liệu giả lập). Script 03 là thủ tục thiết kế tham khảo, không bắt buộc vì API hiện xử lý transaction bằng Node adapter.
3. Tạo tài khoản kết nối SQL Server riêng có quyền tối thiểu đọc/ghi các bảng của ứng dụng; không dùng tài khoản sa.
4. Sao chép `.env.example` thành `.env`, đặt `DB_PROVIDER=mssql`, `SQL_HOST`, `SQL_PORT`, `SQL_DATABASE`, `SQL_USER`, `SQL_PASSWORD`. Cấu hình TLS đúng với máy chủ.
5. `npm install`, sau đó `npm run seed:accounts` (chỉ DEMO_MODE=true). Cuối cùng `npm run dev`.

**Lưu ý:** adapter SQL Server dùng parameterized SQL và transaction SERIALIZABLE, có retry deadlock; schema và adapter đã được viết, tuy nhiên chưa chạy tích hợp với SQL Server 2022 thật trong môi trường tạo gói. Cần thử trên SQL Server và chạy lại bộ kiểm thử tương đương trước khi triển khai.

## 6. Google/Apple, SMTP và VNPay Sandbox

Các nhà cung cấp sẽ bị khóa nếu thiếu thông tin cấu hình; không có nút giả thành công. Tạo tài khoản ứng dụng với nhà cung cấp, lấy thông tin thật của môi trường thử nghiệm và khai báo trong `.env`.

- SMTP: SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, SMTP_FROM. Tắt `DEMO_SHOW_OTP` khi dùng email thật.
- Google: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET; callback `PUBLIC_API_URL/api/v1/auth/oauth/google/callback`.
- Apple: APPLE_CLIENT_ID, APPLE_TEAM_ID, APPLE_KEY_ID, APPLE_PRIVATE_KEY; callback `PUBLIC_API_URL/api/v1/auth/oauth/apple/callback`. Cần domain HTTPS, dịch vụ Sign in with Apple và khóa hợp lệ. Không tự liên kết OAuth theo email trùng để tránh chiếm tài khoản.
- VNPay Sandbox: VNPAY_TMN_CODE, VNPAY_HASH_SECRET; IPN `PUBLIC_API_URL/api/v1/payments/webhooks/vnpay`, return `PUBLIC_API_URL/api/v1/payments/vnpay/return`. IPN xác minh chữ ký, số tiền, trạng thái; return URL chỉ điều hướng chứ không xác nhận đơn. VNPay chỉ dùng host Sandbox.
- MoMo, ZaloPay, QR ngân hàng: hiển thị chưa hỗ trợ và không thể tạo giao dịch. Tích hợp giao dịch thật, hoàn tiền thật và đối soát với nhà cung cấp cần triển khai bổ sung.

Tài liệu nhà cung cấp: https://developers.google.com/identity/openid-connect/openid-connect · https://developer.apple.com/sign-in-with-apple/ · https://sandbox.vnpayment.vn/apis/

## 7. Vercel (frontend)

Đưa repository đã giải nén lên GitHub (không commit .env hoặc .data). Trong Vercel chọn Root Directory là `frontend`, Framework Preset Vite, build `npm run build`, output `dist`. Backend Express và SQL Server cần triển khai riêng trên máy chủ có HTTPS và database reachable, không thể chỉ upload Vercel rồi tự có SQL Server. Đặt `VITE_API_BASE` bằng origin của API HTTPS nếu frontend và backend khác origin; đặt `FRONTEND_ORIGIN` tương ứng trên backend. Khuyến nghị cùng site/origin sau reverse proxy; cookie khác site phải cấu hình Secure/SameSite và trình duyệt có thể chặn cookie third-party.

Không có website công khai nào được deploy kèm theo ZIP này.

## 8. An toàn và giới hạn trước khi đưa vào vận hành

- Mật khẩu PBKDF2 có salt, OTP HMAC, OTP hết hạn và giới hạn số lần thử, cookie phiên HttpOnly, chống CSRF, kiểm tra quyền trên server, truy vấn tham số hóa, khóa tồn giao dịch.
- Giao dịch tạo đơn và tạo thanh toán có idempotency, xử lý webhook lặp, hết hạn giữ và hoàn tiền mock; không tin kết quả thanh toán từ URL trình duyệt.
- Môi trường production yêu cầu SQL Server, HTTPS, SMTP, secrets mạnh và tắt chế độ demo. **Chưa phải chứng nhận an toàn để vận hành thật.** Admin không-demo cần TOTP riêng (ADMIN_TOTP_SECRETS_JSON theo username, base32 tối thiểu 160 bit); replay guard và rate limit hiện trong bộ nhớ tiến trình, cần kho lưu trữ phân tán/durable nếu đa instance. Thêm quy trình enrollment/recovery và quản trị secrets trước khi mở ra Internet.
- Nếu tạo database không demo: chạy schema và chỉ phần khởi tạo Roles/Permissions trong seed (không seed MerPerle). Tạo admin đầu tiên bằng `npm run bootstrap:admin`, với biến môi trường BOOTSTRAP_ADMIN_USERNAME, BOOTSTRAP_ADMIN_EMAIL, BOOTSTRAP_ADMIN_NAME, BOOTSTRAP_ADMIN_PASSWORD và secret TOTP riêng. Xóa biến bootstrap ngay sau đó. Không đưa thông tin bí mật vào repo.
- Cần bổ sung kiểm thử trình duyệt, tải, kiểm toán bảo mật, backup/restore, triển khai monitoring, xử lý outbox SMTP nhiều worker, tích hợp thanh toán thực tế, điều khoản và chính sách bảo vệ dữ liệu. Không lưu thông tin thẻ vào hệ thống.

## 9. Kiểm thử

```powershell
npm test
```

Bộ kiểm thử không cần tải npm packages, sử dụng SQLite in-memory nên không đụng tới dữ liệu demo đã lưu. Xem `docs/TRACEABILITY.md` để đối chiếu từng nhóm yêu cầu của hồ sơ. Bộ kiểm thử 25/25 đạt trong môi trường SQLite in-memory; 74/74 tuyến OpenAPI đã có trong dispatcher. Không phải toàn bộ 48 tình huống nghiệm thu đã qua E2E.

Nếu terminal báo EADDRINUSE thì cổng 3000 đang bận. Dừng đúng tiến trình ứng dụng cũ hoặc chọn PORT khác và sửa proxy Vite tương ứng. Nếu Node chưa hỗ trợ node:sqlite, cập nhật Node. Nếu trình duyệt đang mở nhầm URL, kiểm tra terminal báo URL chính xác. Không xóa dữ liệu của bạn; để khởi tạo một cơ sở dữ liệu mới, đổi SQLITE_PATH sang tệp mới.
