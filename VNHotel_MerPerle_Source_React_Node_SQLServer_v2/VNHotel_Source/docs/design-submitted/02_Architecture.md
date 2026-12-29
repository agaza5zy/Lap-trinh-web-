# Kiến trúc, API, bảo mật và triển khai

## 1. Kiến trúc

React Router + CSS modules/design tokens + API client chạy trên Vercel. Express API độc lập (REST JSON /api/v1) trên host hỗ trợ Node.js; worker/job chạy riêng và SQL Server trên mạng riêng, không expose port DB ra internet. Lưu ảnh bằng object storage, chỉ URL trong SQL. Email, Google, Apple, payment là adapter độc lập. Frontend không bao giờ giữ DB credentials, OAuth private key hoặc payment secret.

**Mô hình modules:** Auth, User, Hotel, Inventory, Pricing, Booking, Payment, Stay, Promotion, Review, Notification, Admin. Mỗi module: route → middleware authentication/authorization → validator → service → repository → SQL. Repository chỉ dùng tham số kiểu SQL; transaction do service/procedure điều phối.

**Cấu trúc mã nguồn dự kiến**

```
vnhotel/
  frontend/
    src/{pages,components,layouts,features,services,styles}
    public/
    vercel.json
  backend/
    src/{config,middleware,modules,adapters,jobs,db,utils}
    tests/
    .env.example
  database/{migrations,seeds}
  docs/{srs,diagrams,openapi}
```

API định nghĩa chi tiết trong api/openapi.json. Chuẩn response thành công JSON, HTTP 201 cho tạo tài nguyên; 400 input, 401 thiếu auth, 403 thiếu quyền, 404 resource không tồn tại hoặc không thuộc phạm vi người gọi, 409 xung đột tồn/giá/idempotency, 422 validation nghiệp vụ, 429 rate limit, 500 lỗi hệ thống (message chung, request ID). Không trả stack trace, hash, session secret. Cần endpoint phân trang, filtering sort whitelist. ID bigint được biểu diễn chuỗi trong JSON để tránh mất chính xác JavaScript. Tiền VND trong API là số nguyên an toàn (giới hạn giao dịch), DB DECIMAL(18,2).

## 2. Identity và access control

- Local password: Argon2id với tham số benchmark; không đưa credentials mẫu vào repo. Đăng ký trả message chung, xác minh OTP trước ACTIVE.
- OTP: dùng CSPRNG, HMAC với server secret + otp id/purpose và salt/nonce; không lưu mã gốc. TTL 5 phút, tối đa 5 thử, giới hạn gửi theo account/IP, cooldown. Reset grant ngẫu nhiên hash, dùng một lần, hạn ngắn. Reset password thu hồi sessions.
- OAuth: Authorization Code Flow (PKCE nếu provider/client hỗ trợ), state, nonce, kiểm issuer/audience/signature/expiry. Apple có thể dùng private relay email; không tự liên kết chỉ bằng trùng email. Tài khoản OAuth cần email xác minh/recovery phù hợp. Google/Apple thật phụ thuộc console, ID, redirect URIs, keys; Apple yêu cầu điều kiện nhà phát triển tương ứng, chưa configured.
- JWT access token thời hạn ngắn, refresh token ngẫu nhiên luân chuyển và lưu hash, revoke on logout. Ưu tiên HttpOnly Secure cookies trên deployment cùng site; khi cross-origin dùng CORS allowlist chính xác, CSRF token và Origin validation, không wildcard credentials. Không localStorage token dài hạn.
- RBAC permission và scope: Customer chỉ own resource; quản lý và nhân viên qua HotelUsers, không dựa vào hotel_id client gửi; Admin MFA + audit. Mỗi endpoint phải có policy mặc định deny.
- Upload: hạn size/mime/scan, random object key, private nếu hồ sơ duyệt; không tin extension. PII tối thiểu, mã hóa transport/storage, phân quyền DB, retention/backup đã kiểm thử.

## 3. Thuật toán tồn phòng

Tồn công khai theo khóa (room_type_id, stay_date). Để truy vấn k đêm, yêu cầu đủ k dòng và MIN(available) >= số lượng; đồng thời đủ bảng giá cho từng đêm. Có thể cache danh sách nhưng quote và hold phải đọc dữ liệu nguồn. Khóa kiểm tra hết kỳ và cập nhật có điều kiện trong một transaction. Thất bại một đêm rollback cả kỳ; deadlock rollback và retry có giới hạn cùng idempotency key. Không giữ bằng trình duyệt.

```
available = total_quantity - reserved_quantity - sold_quantity - blocked_quantity
total = SUM(quantity của nhóm * price_per_night của từng đêm)
```

Khi giữ: khóa, xác nhận > 0, đủ room/rate, insert booking/nights/guests, reserved += qty. Hạn từ thời điểm transaction có thể giữ thành công; timezone UTC. Tạo payment theo số tiền snapshot. Worker mỗi phút tìm PENDING_PAYMENT và hết hạn, gọi ExpireBooking từng id trong transaction. Đồng thời thanh toán lock cùng booking row; thông báo sau commit bằng outbox.

Block bảo trì và điều chỉnh capacity phải thực hiện bằng transaction khóa đúng inventory rows, check available không âm; bảng total từng ngày phải nhất quán với capacity hiệu lực. Không giảm công suất lịch sử. Thêm lịch giá và inventory theo horizon tối thiểu 365 ngày bằng job, không tạo phòng STAFF.

## 4. Thanh toán Sandbox

Adapter chuẩn:

- createPayment(paymentCode, amount, VND, returnUrl, notifyUrl) → checkout URL/QR do provider.
- verifyWebhook(rawBody, headers) → eventId/transactionId/amount/currency/result (xác thực chữ ký, timestamp/replay theo provider).
- queryPayment(code) → đối soát khi callback mất/không chắc.
- requestRefund(refundCode, paymentId, amount) → id/ref status, xác thực callback refund.

Không lưu dữ liệu thẻ, PIN, mật khẩu ngân hàng. Return URL chỉ điều hướng UI, UI GET trạng thái đơn từ backend. Webhook route chỉ tin signature server xác minh, so số tiền/currency, payment code và provider; UNIQUE(provider,event_id) + UNIQUE(provider,transaction_id), payload digest để phát hiện conflict. Payment SUCCEEDED và booking CONFIRMED là trạng thái độc lập. Với giao dịch thành công quá hạn hoặc capture thừa khi booking đã có một payment thành công: không tái xác nhận, tạo refund REQUESTED, queue đối soát. Với số tiền lệch, giữ REVIEW và thông báo Admin; không tự hoàn khi chưa đối soát số tiền đã nhận.

MVP ít nhất một adapter Sandbox; MOCK là môi trường test nội bộ, không public trong production. Cấu hình VNPAY/MOMO/ZALOPAY/QR chỉ bật khi có thông tin merchant và endpoint thử nghiệm hợp lệ. Không sử dụng khóa production hoặc tiền thật.

**Cancellation và refund:** backend tính chính sách snapshot theo ngày/giờ địa phương, phân bổ discount theo nhóm phòng nếu có. Khóa booking/payment trong transaction; hủy PENDING → release reserved; CONFIRMED trước check-in → release sold tương lai, tạo cancellation + refund nếu phù hợp, audit. Không giải phóng đêm đã ở. Mỗi refund có khóa idempotency, tổng refund thành công/đang xử lý không vượt tổng đã capture. Refund xử lý ngoài transaction với outbox và retry. Phần này là thiết kế service cần cài đặt.

## 5. Check-in/out và phòng nội bộ

Khi nhận phòng, service khóa booking/room đã chọn (room ID theo thứ tự), kiểm quyền và cùng hotel/room type; kiểm khoảng [start,end) không chồng giao với assignment chưa release, số lượng assignment khớp quantity. Tạo Stay, RoomAssignments và chuyển room OCCUPIED, booking CHECKED_IN trong cùng transaction. Khi checkout ghi thời điểm, release assignment và status CLEANING; sold history giữ nguyên. StaffRoomAssignment chỉ room type is_public=0; kiểm nhân viên được phân công và thời gian không trùng bằng lock room row. Không đưa room STAFF vào booking public.

## 6. Cấu hình triển khai đề xuất

| Thành phần | Biến môi trường / việc cần cấu hình |
|---|---|
| React/Vercel | VITE_API_BASE_URL (public), HTTPS/domain, rewrite SPA; không chứa secret |
| API | NODE_ENV, PORT, FRONTEND_ORIGIN, COOKIE_DOMAIN, ACCESS_TOKEN_SECRET, CSRF_SECRET |
| SQL Server | SQL_HOST, SQL_PORT, SQL_DATABASE, SQL_USER, SQL_PASSWORD, encryption; DB user least privilege |
| OTP/email | SMTP host/port/user/password hoặc API key; OTP_HMAC_SECRET, verified sender |
| OAuth | Google Client ID/secret; Apple Client ID/Team ID/Key ID/private key, callback URLs |
| Payment | sandbox merchant IDs, secrets, endpoint, webhook URL, RETURN_URL |
| Worker | queue config, expiry interval, outbox retry, log/monitoring |

Secrets lưu ở host secret manager, không commit .env. Dùng CI lint/test/build, migration có kiểm tra backup và rollback, staging riêng. Deploy thứ tự DB → API/worker → frontend → E2E staging → nghiệm thu. Mục tiêu backup/restore và load test phải đo được trước công khai.

## 7. Tình trạng thiết kế

DDL/seed/procedures là baseline để thử trên SQL Server trống. Schema có CHECK, FK, unique, index, cross-hotel composite FK; còn các invariant nhiều hàng (room overlap, role scope, promotion usage, max refund, state transitions, application approval, capacity reconcile, đủ khách lưu trú) thuộc service transaction triển khai sau. SQL procedure giữ phòng hiện hỗ trợ giá không discount, một khách liên hệ chính; service phiên bản khuyến mãi phải mở rộng transaction, không sửa total ở frontend. Không tuyên bố hệ thống bảo mật/production hoàn chỉnh khi chưa có code, cấu hình thật và test.
