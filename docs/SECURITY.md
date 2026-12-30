# Kiểm soát bảo mật và phạm vi xác minh

Phạm vi chỉ dành cho đồ án. Không dùng dữ liệu thực, mã ngân hàng hay giấy tờ thật. Các kết quả dưới đây là kiểm tra chức năng trong mã nguồn, không phải chứng nhận an toàn.

| Rủi ro | Biện pháp trong bản bàn giao |
|---|---|
| SQL Injection và cập nhật trường ngoài ý muốn | Tham số mssql, truy vấn quản lý lấy từ danh sách cố định, schema Zod strict cho lệnh ghi. Tên DB bị giới hạn bằng biểu thức chính quy. |
| XSS, tải ảnh | React hiển thị dưới dạng văn bản. Ảnh JPEG, WebP và PNG tối đa 5 MB phải giải mã được, tối đa 24 triệu điểm ảnh, chuyển WebP và đổi tên ngẫu nhiên. CSP và header ở cấu hình Vercel. |
| CSRF và phiên | Cookie sid HttpOnly SameSite=Lax, Secure ở demo. DB giữ SHA-256 token ngẫu nhiên, hạn 7 ngày và 24 giờ không hoạt động. Token CSRF theo cookie, header và origin. OAuth có state riêng. |
| Đoán mật khẩu và OTP | Argon2id, hạn chế IP và tài khoản, OTP sáu số HMAC 5 phút, tối đa 5 lần thử, 60 giây giữa các mã, 5 lần gửi/giờ. Reset token lưu hash, dùng một lần trong 10 phút. |
| IDOR và quyền | Route kiểm tra vai trò, khách truy vấn theo user_id. Buồng phòng chỉ nhận dữ liệu phòng và ca của mình. Khóa hoặc đổi quyền thu hồi phiên. Không tự khóa hay sửa vai trò của mình. |
| Thanh toán giả và đặt trùng | Tính tiền tại server, giao dịch mô phỏng bằng sự kiện HMAC nội bộ, không có webhook HTTP công khai. PK phòng–đêm, khóa SQL theo giao dịch, khóa duy nhất giao dịch đang chờ và kiểm tổng hoàn. |
| Thông tin nhạy cảm | Log HTTP chỉ có requestId, trạng thái và mẫu đường dẫn. OTP console chỉ dành cho local. Không lưu số giấy tờ thật. Tệp .env, upload và kết quả test không được đưa vào Git. |

### Việc cần làm trước khi mở quyền rộng hơn

- Máy local sử dụng Windows Authentication theo người đang chạy. Dùng tài khoản DB ít quyền riêng khi triển khai. Tách khóa theo môi trường. Thu hồi tất cả phiên khi cần xử lý sự cố, thay bí mật bị lộ và đánh giá ảnh hưởng trước khi đổi khóa OTP.
- Lần đăng nhập sai theo tài khoản được lưu trong SQL bằng mã HMAC. Bộ đếm IP vẫn nằm trong bộ nhớ từng tiến trình. Trước khi nhân rộng cần kho giới hạn chung, cấu hình proxy đã kiểm chứng và kiểm soát truy cập cổng API.
- Bật MFA Admin với SMTP thử, giới hạn người nhận thư tại relay, đặt chính sách lưu dữ liệu. Luồng yêu cầu riêng tư cần người quản trị thực hiện xuất hoặc chỉnh sửa có kiểm soát. Ẩn danh có giới hạn cho dữ liệu lưu trú và liên hệ. Rà lại bản sao lưu và văn bản tự do trước khi xác nhận yêu cầu xóa.
- Xuất Excel, xuất JSON cá nhân, quản lý quyền và cấu hình yêu cầu lần xác thực gần nhất trong 5 phút. Làm mới phiên không gia hạn mốc này. Cần giám sát, kiểm thử phục hồi định kỳ và rà soát độc lập. Chưa chứng minh không còn lỗi mức cao. Không dùng cho kinh doanh.
