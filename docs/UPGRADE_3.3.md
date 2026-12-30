# Cập nhật VNHotel 3.3 từ phiên bản 3.2

## Trên Windows (máy đã chạy bản 3.2)

1. Dừng ứng dụng bằng Ctrl+C. Giữ SQL Server hoạt động; sao lưu DB nếu có thể.
2. Giải nén ZIP 3.3 tại thư mục khác với dự án đang sử dụng. Mở PowerShell tại thư mục VNHotel mới chứa Apply-Upgrade.ps1.
3. Chạy (sửa đường dẫn Target nếu khác):
   ```powershell
   powershell -NoProfile -ExecutionPolicy Bypass -File .\Apply-Upgrade.ps1 -Target "C:\Users\Lenovo\Downloads\VNHotel-source\VNHotel"
   ```
   Kiểm tra đường dẫn, danh sách tệp và nhập YES. Script sao lưu các tệp bị ghi đè, kiểm tra migration 001–008, không chạm vào .env, node_modules hoặc SQL Server.
4. Quay về dự án cũ, chạy:
   ```powershell
   cd "C:\Users\Lenovo\Downloads\VNHotel-source\VNHotel"
   npm.cmd run dev
   ```
   Không có migration/dependency mới; không chạy setup hoặc seed lại trên DB hiện tại. Vào http://localhost:5173 và tải lại trang bằng Ctrl+F5.

## Kiểm tra theo vai trò

- Admin: /admin/reports – bảng điều hướng phân nhóm, báo cáo, biểu đồ, quản lý danh mục, sơ đồ phòng, tài chính và nhật ký.
- Desk: /staff/dashboard – xem khách đến/đi/đang ở, danh sách đơn lọc trạng thái từ API, tìm kiếm và phân trang, sơ đồ theo tầng, mở/đóng ca với tiền dự kiến và tiền thực đếm.
- Clean: /housekeeping/tasks – sơ đồ theo tầng, lọc dọn phòng/trạng thái phòng, chuyển trạng thái theo quyền, không hiển thị thao tác cho nhiệm vụ được phân người khác.
- Mật khẩu hiện có giữ nguyên. Chỉ xem trong .env local, không gửi qua chat, không ghi vào Git. Đăng xuất giữa các vai trò.
- Dữ liệu rỗng là bình thường nếu chưa phát sinh đơn/ca/chuyển phòng. Thực hiện nghiệp vụ demo để phát sinh dữ liệu; không dùng dữ liệu giả trang trí thay cho số liệu thật trong DB.

## Nghiệm thu tại máy chủ dự án

Ở cửa sổ riêng, chạy npm.cmd run lint và npm.cmd run build. Sử dụng DB test riêng đã cấu hình, không dùng DB đang trình diễn: npm.cmd run db:test, npm.cmd test, npm.cmd run test:e2e. Dừng dev trước khi chạy E2E nếu trùng cổng. Kiểm thử thêm luồng khách đặt đơn → lễ tân nhận/trả phòng → buồng phòng dọn → quản trị kiểm tra báo cáo và lịch sử. Kiểm tra tài khoản khách không đọc được dữ liệu của người khác, clean không có quyền admin. Kiểm tra lại các số liệu thực tế trên SQL Server.

Nếu cần quay lui, dừng dev và phục hồi các tệp trong thư mục backup do script thông báo, xóa các tệp mới có trong new-files.txt. Không phục hồi hoặc xóa dữ liệu SQL chỉ để quay lui giao diện.

## Trước khi đưa demo ra Internet

Xem DEPLOY.md. Triển khai frontend Vercel, backend Azure App Service, DB riêng có TLS, domain HTTPS, kiểm tra rewrite API và cookie. Không dùng lại mật khẩu/quyền và secrets local; dùng DB demo sạch, thay mật khẩu các tài khoản seed, cấu hình SMTP và MFA quản trị nếu mở quyền truy cập. Trước hết nghiệm thu ở phạm vi giới hạn. Khi công bố chỉ cung cấp URL cho khách thử; không công khai tài khoản nội bộ. Website nên giữ thông báo mô phỏng và không tiếp nhận tiền hoặc thông tin giấy tờ thật.

Không thay QR mô phỏng bằng QR tài khoản ngân hàng cá nhân. Nút thanh toán thành công trong demo không kiểm tra giao dịch ngân hàng và không chứng minh đã thu tiền. MoMo/VNPAY cũng đang là mock. Nếu sau này làm hệ thống thu tiền thật, cần thiết kế chế độ thanh toán riêng, đăng ký/tích hợp merchant chính thức, xác minh callback/IPN hoặc xác nhận đối soát ngân hàng phía server; không xác nhận đơn chỉ từ nút bấm, ảnh biên lai hay URL chuyển hướng. Phải kiểm tra số tiền, mã đơn, tính duy nhất giao dịch, hoàn tiền và bảo vệ thông tin trước khi sử dụng thực tế. Phiên bản này không thực hiện tích hợp thu tiền thật.
