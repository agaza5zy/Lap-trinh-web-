# VNHotel 3.2 · Nâng cấp trải nghiệm mô phỏng

Đây là bản nâng cấp từ VNHotel 3.1 / migration 007. Không phải website thương mại. Không thu tiền thật.

## Cập nhật trên máy Lenovo đang chạy bản 3.1

1. Dừng VNHotel bằng Ctrl+C trong terminal đang chạy website.
2. Giải nén bản mới vào **thư mục mới**, không ghi đè trực tiếp lên bản cũ.
3. Mở PowerShell tại thư mục VNHotel mới (có tệp Apply-Upgrade.ps1).
4. Chạy:

   ```powershell
   powershell -NoProfile -ExecutionPolicy Bypass -File .\Apply-Upgrade.ps1
   ```

   Nhập đường dẫn đến thư mục VNHotel **cũ**, nơi có package.json và .env. Script xác nhận tên dự án/migration 001–007, liệt kê thay đổi, sao lưu các tệp bị tác động vào thư mục bên cạnh bản cũ và chỉ sao chép các tệp cập nhật. Không sao chép/tạo lại .env, không sửa package.json, package-lock.json hoặc node_modules. Không chạy SQL tự động.

5. Mở thư mục VNHotel cũ (vừa được cập nhật) trong VS Code. Giữ nguyên .env của máy. Chạy:

   ```powershell
   npm.cmd run db:migrate
   npm.cmd run dev
   ```

   Migration 008 chỉ bổ sung ba dịch vụ mẫu còn thiếu ở DB đã có phòng. Không xóa bảng, phòng, người dùng, đơn, giao dịch, không thay đổi giá cũ. Không chạy setup hoặc seed lại nếu đã có dữ liệu. Nếu gặp lỗi hãy dừng tại lệnh lỗi; không xóa DB. Đối với bản cài mới hoàn toàn, làm theo README và chạy seed sau migrate.

6. Mở http://localhost:5173 và http://localhost:5173/api/v1/health/ready. Kiểm tra tài khoản và đơn cũ trước khi tạo đơn mới.

Có thể cập nhật thủ công bằng cách sao chép từng tệp trong UPGRADE-FILES.txt từ bản mới sang bản cũ sau khi sao lưu các tệp tương ứng. Nếu cần quay lui, dừng app, phục hồi mã cũ; 008 chỉ bổ sung dữ liệu. Không chỉnh sửa checksum hoặc xóa bản ghi schema_migrations. DB là tài sản riêng, sao lưu DB trước khi chạy migration nếu có dữ liệu cần giữ.

## Kịch bản kiểm thử

- Trang chủ: ảnh khu nghỉ dưỡng, 4 ảnh hạng phòng minh họa, dịch vụ thực tế lấy từ API, lọc ngày.
- Đăng ký / xác minh email / đăng nhập; khi EMAIL_PROVIDER=console mã OTP nằm ở terminal riêng.
- Chọn hạng phòng, ngày, khách; xem giá từng đêm, tổng trước ưu đãi, mã giảm giá, tổng cuối cùng; giữ phòng.
- Chọn QR, MoMo hoặc VNPAY. VNPAY có lựa chọn ngân hàng **giả**. Mã QR chứa chuỗi VNHotel-DEMO, không có số tài khoản hay mã chuyển tiền. Các giao dịch đều xác nhận trên backend qua endpoint mock hiện hữu.
- Bấm mô phỏng thành công. Kiểm tra trạng thái xác nhận, phiếu đặt phòng, in hoặc chọn Save as PDF của trình duyệt.
- Tạo đơn khác, thử thất bại/hủy/chờ trong mục kiểm thử tình huống khác rồi trở về đơn để tạo giao dịch mới nếu còn hạn. Không thử lại đơn hết hạn.
- Lễ tân: mở ca, nhận phòng, thêm dịch vụ ăn uống/spa/đưa đón, thu mô phỏng đủ và trả phòng.
- Khách sau trả phòng có thể gửi một đánh giá; vào lại đơn để xem đánh giá đã gửi. Không tạo đánh giá giả tự động.
- Admin/Lễ tân: sơ đồ theo tầng, đối chiếu trạng thái; buồng phòng cập nhật trạng thái dọn. Giữ nguyên 400 phòng (380 kinh doanh/20 nội bộ).
- Kiểm thử màn hình nhỏ, xem lịch sử thanh toán, hoàn tiền, báo cáo.

## Gmail và Google OAuth thật (tùy cấu hình, chưa kích hoạt)

Mã nguồn đã hỗ trợ Google OIDC và gửi SMTP. Không cần Apple; không có chức năng đăng nhập Apple. Giữ APPLE_ENABLED=false để tương thích cấu hình 3.1 và bảo vệ chế độ demo.

### Gmail SMTP

Dùng hộp thư **riêng cho đồ án**, chỉ gửi email đến các địa chỉ thử nghiệm do bạn kiểm soát. App password có thể không khả dụng đối với một số loại tài khoản hoặc chính sách. Đây không phải mật khẩu Gmail thông thường. Google yêu cầu xác minh hai bước để tạo app password; xem https://support.google.com/accounts/answer/185833. Không gửi app password hoặc Client Secret vào chat, không commit lên Git.

Chỉnh các biến **hiện có** trong .env của bản đang chạy (không thay những khóa khác):

```dotenv
EMAIL_PROVIDER=smtp
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_USER=your_test_mailbox@gmail.com
SMTP_PASSWORD=YOUR_PRIVATE_APP_PASSWORD
```

Restart backend. Thử OTP trên email thuộc quyền kiểm soát của bạn; frontend sẽ hướng dẫn kiểm tra hộp thư thay cho terminal khi ở chế độ SMTP. Thư đặt phòng, xác nhận, hủy và hoàn tiền dùng outbox kiểm tra mỗi phút, có thử lại khi lỗi. Có thể có thư tồn đọng từ trước, hãy dùng hộp thư/dữ liệu thử và kiểm tra outbox trước khi bật SMTP. Không bật SMTP trên hệ thống dùng địa chỉ người ngoài không đồng ý. Nếu lỗi, trả EMAIL_PROVIDER=console trên localhost và restart. Không dùng console trên cloud.

### Google OAuth

Tạo OAuth Client loại Web application của dự án Google Cloud/Google Auth Platform riêng. Cấu hình consent, thêm chính tài khoản thử nghiệm nếu ứng dụng còn ở chế độ test. Redirect URI chính xác:

```text
http://localhost:5173/api/v1/auth/google/callback
```

Trong .env:

```dotenv
GOOGLE_ENABLED=true
GOOGLE_CLIENT_ID=YOUR_CLIENT_ID
GOOGLE_CLIENT_SECRET=YOUR_PRIVATE_CLIENT_SECRET
GOOGLE_REDIRECT_URI=http://localhost:5173/api/v1/auth/google/callback
APPLE_ENABLED=false
```

Restart. Nút Google xuất hiện ở đăng ký/đăng nhập. Người mới hoàn thiện hồ sơ, email đã tồn tại cần liên kết từ trang cá nhân sau đăng nhập nội bộ. Với Vercel phải đổi URI bằng domain HTTPS thực, đăng ký chính xác ở Google, và cấu hình biến server Azure. Xem https://developers.google.com/identity/protocols/oauth2/web-server.

Không giả lập Google bằng token tự tạo; không kích hoạt OAuth/SMTP nếu chưa có thông tin chính chủ. Chưa triển khai Azure/Vercel trong bản này. Tiếp tục docs/DEPLOY.md sau khi local kiểm thử thành công.

## Ảnh

apps/web/public/photos chứa ảnh nguyên bản tạo bằng AI cho đồ án, không đại diện khách sạn MerPerle hoặc khách sạn thực tế. Bản nâng cấp thay cách hiển thị ảnh SVG mẫu bằng ảnh mới; ảnh đã tải lên từ Admin vẫn được ưu tiên (không thay đổi URL ảnh trong SQL). Các ảnh SVG cũ giữ lại để tương thích.
