# Đối chiếu VNHotel với bộ hồ sơ thiết kế người dùng cung cấp

## 1. Nguồn chính thức của phiên bản 1.1.0

File ZIP do người dùng chép vào thư mục làm việc: `VNHotel_MerPerle_Ho_So_Phan_Tich_Thiet_Ke_v1.zip` (75.613 byte, ZIP hợp lệ, 16 tệp).

SHA-256: `7fcb7760c75152cdbd7b8eb4e78a34e0fe97ed4af944a61cb34e6b268c3e6bb2`.

Đã mở file ZIP trực tiếp và so từng byte của 16 mục với bản hồ sơ có sẵn: **16/16 trùng nội dung**. Toàn bộ 16 tệp được giữ nguyên trong `docs/design-submitted/`: SRS, kiến trúc, roadmap, ERD, UML Draw.io, API OpenAPI, SQL, wireframe và test plan. Do vậy bản thiết kế vừa gửi chính là phiên bản đã dùng làm nền tảng trước đó, không có nội dung khác cần thay thế. Bản này vẫn bổ sung những chức năng trước đó chưa sát yêu cầu.

## 2. Các nhóm yêu cầu

| Nhóm trong SRS | Mã thực thi | Tình trạng / giới hạn |
|---|---|---|
| AUTH-01–03, 06–11 | auth.mjs, app.mjs, AuthPage, Profile | Đăng ký, email OTP, đăng nhập/reset/đổi mật khẩu, khóa tài khoản, session rotation và thu hồi, TOTP cho admin ngoài demo. Phiên server opaque cookie thay cho JWT access token; không lưu token trên localStorage. |
| AUTH-04–05 | providers.mjs, auth.mjs | Google/Apple adapter xác minh OIDC; chỉ bật có credentials hợp lệ. Không tự liên kết khi email trùng. Chưa thử với provider thật và chưa có UI tự liên kết thêm provider cho tài khoản đang tồn tại. |
| USER-01–07 | account-admin.mjs, auth.mjs, Profile | Sửa tên/điện thoại/ảnh HTTPS, đổi email bằng OTP mới, xem OAuth đã liên kết, quản lý phiên. Chưa triển khai dịch vụ upload ảnh. |
| SEARCH-01–11 | catalog.mjs, SearchPage, SearchBar | Tên/địa điểm, ngày, số khách, giá, sao, tiện nghi, loại, sort, tồn theo mọi ngày, phân trang. Tìm tiếng Việt không dấu; bộ lọc số phòng hiện tìm loại đáp ứng riêng lẻ. |
| HOTEL-01–10 | catalog.mjs, account-admin.mjs, hotel detail, portal | Ảnh URL, địa chỉ, tọa độ nếu được xác nhận, tiện nghi, hạng sao, chính sách từ gói giá, hồ sơ nộp/duyệt/publish, đình chỉ. Không tự tạo tọa độ hay sao thực tế của MerPerle. |
| ROOM-01–10 | catalog.mjs, booking.mjs, Types/Rooms/Inventory panels | Phòng vật lý và loại, ảnh, sức chứa, giá/ngày, block tồn, nhân viên riêng, job mở rộng 365 ngày. Demo có giá seed tự mở rộng; khách sạn thương mại tự thiết lập giá đã duyệt, chưa có giá thì không mở bán. |
| BOOKING-01–12 | booking.mjs, HotelPage/Checkout/PaymentPage/MyBookings | Quote, nhóm phòng/khách, snapshot giá/chính sách, hold 15 phút, mã đơn, lịch sử, hủy và hết hạn. Giới hạn 30 đêm/10 phòng. |
| PAYMENT-01–10 | providers.mjs, booking.mjs, account-admin.mjs | Mock Sandbox chạy nội bộ, VNPay Sandbox có adapter và IPN/return kiểm tra. MoMo/ZaloPay/QR chưa triển khai vì SRS chỉ yêu cầu ít nhất một adapter MVP có cấu hình. Hoàn tiền Mock đã kiểm thử, hoàn tiền VNPay và đối soát chủ động chưa thực hiện. |
| STAY-01–06 | booking.mjs, StayPanel | Gán phòng chống trùng, check-in/out và timestamp, báo sự cố, no-show có lý do và audit. Chính sách no-show bổ sung: được ghi từ ngày sau ngày nhận, giải phóng đêm chưa ở từ ngày hiện tại, không tự cam kết hoàn tiền. |
| REVIEW-01–05 | account-admin.mjs, customer/portals | API tạo/sửa trong 7 ngày, báo cáo, kiểm duyệt; giao diện tạo/sửa đánh giá, báo cáo và kiểm duyệt. |
| PROMOTION-01–06 | catalog.mjs, booking.mjs, PromotionPanel | Tạo mã, giá trị, hạn, giới hạn, kiểm tra trong transaction, lưu PromotionUsages; danh sách mã với lượt đã dùng/giới hạn; chưa có danh sách giao dịch coupon theo từng đơn. |
| NOTIFICATION-01–06 | auth.mjs, booking.mjs, account-admin.mjs, app.mjs | OTP, thông báo nội bộ, outbox email sau commit cho xác nhận, hết hạn, hủy, no-show, refund. Retry được kiểm thử với SMTP mô phỏng; SMTP thực, durable multi-worker claim chưa nghiệm thu. |
| ADMIN-01–11 | account-admin.mjs, AdminPortal | Người dùng, vai trò, xét duyệt, đình chỉ, giao dịch/refund sandbox, audit, báo cáo. Báo cáo thu ngày Việt Nam, ghi rõ mô phỏng. |

## 3. Kiểm thử

- `backend/test/workflow.test.mjs`: 11 nhóm thử luồng nghiệp vụ gốc (bao gồm tranh chấp tồn, OTP, phân quyền, trạng thái, thanh toán trễ, hủy/refund, phòng nội bộ).
- `backend/test/static-mfa.test.mjs`: 2 kiểm thử tệp giao diện tĩnh và TOTP.
- `backend/test/design-conformance.test.mjs`: 12 kiểm thử mới gồm tuyến OpenAPI, tìm kiếm, metadata, đổi email, dữ liệu sai, hết tồn đêm thứ hai, giữ nguyên giá snapshot, coupon giới hạn, no-show, outbox retry, horizon và timezone.
- **25/25 test chạy đạt trên Node 26.2.0 và SQLite in-memory**, tại thời điểm tạo gói ngày 29/12/2026.
- **74/74 thao tác HTTP** theo OpenAPI của hồ sơ có tuyến tương ứng trong 88 tuyến dispatcher. Việc này kiểm tra method + path, không khẳng định toàn bộ schema request/response của 74 tuyến đã qua thử hợp đồng; tham khảo mã thực thi và tests.

## 4. Điều kiện chưa hoàn tất trước nghiệm thu production

Các tiêu chí AC/NFR phải được thử ở staging. Bộ 25 kiểm thử không đồng nghĩa 48 ca TC của tài liệu đã pass toàn bộ.

- Cài dependency và build React/Express chưa thực hiện được vì registry.npmjs.org bị chặn trong môi trường hiện tại. Kiểm tra cú pháp JavaScript; bản native demo không phụ thuộc npm packages.
- SQL Server 2022 chưa kiểm thử tích hợp thực tế hoặc xác nhận đồng thời qua hai kết nối SQL Server; cần chạy schema, seed và thử staging.
- Credentials Google, Apple, SMTP và VNPay Sandbox, domain HTTPS và callback chưa được cung cấp/xác thực.
- Test trình duyệt thật, accessibility, 50 concurrent/P95, backup/restore, bảo mật và hạ tầng chưa hoàn tất. TOTP replay/rate limiter hiện in-memory; cần dữ liệu bền vững/đa instance.
- Chưa có triển khai Vercel, host API hoặc database thật; không được vận hành tiền thật.

Những phần này được ghi nhận thay vì tạo kết quả nghiệm thu giả.
