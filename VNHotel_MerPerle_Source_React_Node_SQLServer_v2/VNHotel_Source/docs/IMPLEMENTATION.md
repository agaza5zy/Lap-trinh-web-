# Biên bản triển khai phiên bản 1.1.0

Bản đối chiếu mới: xem TRACEABILITY.md và thiết kế nguồn trong design-submitted/. 25/25 bài test đạt; 74/74 thao tác HTTP có tuyến tương ứng. Danh sách dưới là các ca kiểm thử nền tảng.

## Nguồn và phạm vi

- Kế hoạch gốc: `01_SRS.md`, `02_Architecture.md`, `openapi.json`, `Test_Cases.md` (bản thiết kế được giữ lại để tham chiếu).
- Mã thực thi: `backend/src/app.mjs` khai báo API chính xác của phiên bản này. Một số endpoint/field triển khai chi tiết hơn hợp đồng thiết kế; nếu viết client mới, đối chiếu source và test.
- 400 phòng mô phỏng được seed: 150 đơn tiêu chuẩn, 50 đơn cao cấp, 180 đôi, 20 nội bộ.
- React/Vite, backend Express, SQL Server adapter và demo SQLite. Demo HTML/JS dùng chính API, không chỉ là giao diện dữ liệu giả tĩnh.

## Kiểm tra tự động

1. Seed phòng và loại trừ nội bộ khỏi đặt phòng.
2. Đăng ký, OTP sai/lặp, đổi mật khẩu, thu hồi session.
3. Quyền theo khách sạn, CSRF, CORS.
4. Báo giá, giữ phòng, idempotency, thanh toán lặp.
5. Hết hạn, giải phóng một lần, giao dịch trả về muộn tạo yêu cầu hoàn.
6. Hai yêu cầu tranh phòng cuối không bán vượt.
7. Hủy, tính hoàn tiền, trả tồn.
8. Nhận/trả phòng, đánh giá và chống đánh giá lặp.
9. Phòng nội bộ và chống trùng phân phòng nhân viên.
10. Duyệt hồ sơ đa khách sạn và cách ly dữ liệu.
11. Cổng chưa cấu hình bị vô hiệu; return URL không xác nhận đơn.
12. Phục vụ đúng file HTML, JS, CSS và hình ảnh demo.
13. TOTP admin với vector công khai chuẩn và mã sai.

## Các phần cần xác minh tiếp

- Npm registry không truy cập được trong môi trường tạo gói, nên chưa cài React/Vite/Express và chưa chạy build React; đã kiểm tra cú pháp JS. 
- Node local runner khởi động được, nhưng môi trường sandbox chặn kết nối loopback từ công cụ kiểm thử. Chưa xác nhận bằng trình duyệt thực tế.
- Tests nghiệp vụ chạy trực tiếp qua API dispatcher và SQLite, chưa chạy giao tiếp SQL Server. 
- Google, Apple, SMTP, và VNPay Sandbox chỉ là tích hợp cấu hình; cần credentials hợp lệ, callback HTTPS khi cần, và kiểm thử với nhà cung cấp. MoMo/ZaloPay/QR và hoàn tiền bên ngoài chưa triển khai.
- Hồ sơ này là bản MVP học tập, không phải hệ thống đã kiểm định production.
