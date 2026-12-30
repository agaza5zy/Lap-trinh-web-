# VNHotel 3.4 – cập nhật giao diện và chuẩn bị GitHub

Bản phát hành đầy đủ, dựa trên 3.3. Bỏ dải chữ đầu trang theo yêu cầu chủ dự án. Thông báo ngắn ở dưới bộ tìm phòng và chân trang xác định website trải nghiệm, không nhận đặt phòng hoặc thu tiền thật. Thanh toán và phiếu vẫn ghi rõ mô phỏng. Không đổi backend, cơ sở dữ liệu, dependency hoặc thông tin xác thực.

## Cập nhật dự án 3.3 đang chạy trên Windows

Dừng dev bằng Ctrl+C. Giải nén bản mới vào thư mục riêng, mở PowerShell tại thư mục VNHotel mới có Apply-Upgrade.ps1 rồi chạy:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\Apply-Upgrade.ps1 -Target "C:\Users\Lenovo\Downloads\VNHotel-source\VNHotel"
```

Kiểm tra đích, nhập YES. Sau đó:
```powershell
cd "C:\Users\Lenovo\Downloads\VNHotel-source\VNHotel"
npm.cmd run dev
```
Tải lại trang Ctrl+F5. Không cần migrate hoặc seed; giữ nguyên .env và DB. Nếu dùng cài mới từ ZIP, tham khảo README.

## Chuẩn bị GitHub

Đây là toàn bộ mã nguồn, gồm apps/api, apps/web, 8 migration, lockfile, ảnh, kiểm thử, CI và tài liệu. Giải nén ZIP và đưa nội dung trong VNHotel lên GitHub, không chỉ tải ZIP lên làm mã nguồn. Có thể dùng dự án cũ đã cập nhật 3.4 để tiếp tục Git nếu đã có kho riêng; không khởi tạo kho chồng lên kho hiện tại. Nên tạo repo private ban đầu. Nếu dùng Git CLI:

```powershell
git status
git check-ignore .env node_modules apps/web/dist
```

Nếu chưa có repository, khởi tạo bằng git init. Sau đó xem lại danh sách thay đổi (git status), stage các tệp mã nguồn phù hợp (git add .), kiểm tra các tệp đã stage (git diff --cached --name-only), chỉ commit và push sau khi xác nhận không có secret hoặc dữ liệu cá nhân. Nếu đã có remote, kiểm tra git remote -v trước khi push; không force push hoặc tự ghi đè nhánh remote. Không công khai .env, mật khẩu SQL/SMTP/Google, key thanh toán, ảnh QR nhận tiền cá nhân, database dump, dữ liệu khách hoặc log. .env.example chỉ là mẫu. Vercel và Azure dùng biến môi trường riêng; URL Azure mẫu phải sửa sau khi tạo backend.

## Thanh toán

3.4 vẫn chạy mock, không cấu hình QR nhận tiền thật. Mã QR cá nhân chuyển khoản không chứng minh đã nhận tiền, và MoMo/VNPAY mock không xác thực giao dịch thực tế. Nếu phát triển phiên bản thu tiền thật sau này, cần chuyển sang nghiệp vụ riêng: xác minh giao dịch phía server, đối soát và xác nhận có quyền, xử lý trùng lặp/tiền sai/tiền muộn, bảo vệ bí mật và kiểm thử. Không thay ảnh QR mock bằng ảnh thu tiền thật trong bản hiện tại. Apple không triển khai.
