> **Cập nhật 3.5:** hướng dẫn này mô tả phiên bản trước. Xem [thanh toán QR theo đơn](QR_BOOKING_DEPLOY.md) cho bản hiện hành; không tạo giao dịch mô phỏng hoặc trải nghiệm riêng.

# Từ máy cá nhân đến demo trực tuyến

Chưa triển khai hoặc tạo tài nguyên. Các bước dưới đây dành cho môi trường chủ dự án đã phê duyệt. Không bật chế độ thương mại. Kiểm tra lại chi phí, vùng, phiên bản runtime và quyền truy cập trước khi tạo tài nguyên.

## Chuẩn bị

1. Kiểm tra lint, test, build, Playwright, tải, dependency và bí mật theo README. Giữ bản phát hành trước. Tạo bản sao thử, kiểm chữ ký migration và đối chiếu dữ liệu trước khi áp dụng bằng tài khoản triển khai.
2. Chuẩn bị SQL Server 2022 riêng, DB trống đặt tên theo mẫu VNHotel_Lab_ và 8 ký tự hex chữ thường. Cấu hình firewall chỉ cho phép kết nối cần thiết. Bật TLS, chứng chỉ hợp lệ. Môi trường demo yêu cầu DB_TRUST_CERT=false, DB_WINDOWS=false. Điền DB_SERVER, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD bằng App Settings hoặc Key Vault. Tách tài khoản migration có quyền DDL khỏi tài khoản API có quyền đọc, ghi cần thiết và lấy applock. Không dùng sa cho API.
3. Dùng cấu hình bên dưới và chạy npm run db:migrate trên DB demo đã tạo. Seed không chạy trong production. Để có danh mục, dùng một bản local trống được tạo riêng bằng setup, migrate và seed, chưa chứa dữ liệu cá nhân. Chuyển danh mục qua quy trình SQL được phê duyệt hoặc khôi phục bản demo sạch vào máy chủ đích, thay toàn bộ thông tin tài khoản trước khi mở truy cập. Không đưa DB kiểm thử, phiên, log, OTP hay file .env lên mạng. Đối chiếu 400 phòng và bốn loại có thể bán. Chặn truy cập từ người ngoài nhóm thử.
4. Nếu cần ảnh mới, tạo container riêng tư tên rooms, đặt STORAGE_PROVIDER=azure và AZURE_STORAGE_CONNECTION_STRING bằng secret. Web đọc ảnh đã chuyển WebP qua API. SVG mẫu có sẵn trong frontend. Demo không ghi ảnh vào ổ đĩa tạm.
5. Đặt APP_MODE=demo, NODE_ENV=production, DEMO_DATA_ONLY=true, DEMO_PAYMENTS_ENABLED=true, PAYMENT_PROVIDERS=mock, GOOGLE_ENABLED=false, APPLE_ENABLED=false. Tạo riêng SESSION_SECRET, OTP_HMAC_KEY, MOCK_WEBHOOK_SECRET bằng CSPRNG, ít nhất 32 byte mỗi khóa, không dùng lại khóa local. Không đưa khóa vào VITE_*. EMAIL_PROVIDER=disabled khi chưa có SMTP.
6. FRONTEND_ORIGIN là origin HTTPS chính xác của website, không có dấu gạch cuối. PUBLIC_API_URL là origin đó nối /api/v1. Đặt TRUST_PROXY_HOPS theo số lớp proxy đã xác minh và khóa đường truy cập trực tiếp nếu có thể. Không tin vô điều kiện X-Forwarded-For.

## Azure App Service Linux

Chọn runtime Node 24 nếu vùng triển khai hỗ trợ. Đưa gốc npm workspace lên dịch vụ với package.json, package-lock.json, .npmrc, apps/api/package.json, apps/api/src và apps/web/package.json. Bật SCM_DO_BUILD_DURING_DEPLOYMENT để cài dependency tại đích hoặc cài npm ci --omit=dev trong quy trình build Linux. Không mang node_modules Windows lên Linux. Startup command npm start, PORT do nền tảng cấp. Bật HTTPS Only, cấu hình kiểm tra /api/v1/health/ready và duy trì tiến trình chạy để lịch nền hoạt động. Kiểm tra /api/v1/health/live và log requestId.

## Vercel

Sửa destination trong apps/web/vercel.json thành host Azure thực đã duyệt. Chọn thư mục apps/web, cho phép dùng tệp workspace cha, cài npm ci ở gốc, build Vite và xuất dist. API được rewrite trước fallback SPA. Dùng một domain HTTPS cố định cho callback. Kiểm tra refresh /rooms/2, /profile, /my-bookings, cookie HttpOnly Secure SameSite=Lax và CSRF ở origin web. Xác nhận truy cập ẩn danh không đọc được đơn, không có OTP trong log. Kiểm tra không cache phản hồi riêng tư.

## Google và email

- Trong Google Cloud lập OAuth client dạng Web. Chỉ dùng openid email profile. Đăng ký http://localhost:5173/api/v1/auth/google/callback hoặc URL HTTPS cùng đường dẫn trên domain cố định. Đặt GOOGLE_REDIRECT_URI trùng khớp, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET và GOOGLE_ENABLED=true phía server. Restart. Backend lưu state, nonce và PKCE 10 phút. Lần đầu phải hoàn thiện hồ sơ. Email đã có cần đăng nhập nội bộ rồi liên kết từ hồ sơ. Kiểm tra đăng nhập lại, hủy consent và khóa tài khoản. Xem [tài liệu OpenID Connect](https://developers.google.com/identity/openid-connect/openid-connect).
- EMAIL_PROVIDER=smtp cần SMTP_HOST, SMTP_PORT, SMTP_USER và SMTP_PASSWORD. Dùng tài khoản thử có giới hạn người nhận tại máy chủ thư. Cổng 465 dùng TLS trực tiếp, cổng khác yêu cầu STARTTLS. Bật ADMIN_MFA=true sau khi xác nhận hộp thư quản trị nhận được OTP. Nếu disabled, chức năng cần thư bị hạn chế, cần dùng tài khoản thử đã được xác minh. Không dùng email console trên cloud.
- Apple tắt. VNPAY sandbox ngoài phạm vi triển khai hiện tại. Nếu được phê duyệt làm tiếp, cần merchant thử, bí mật thử riêng, callback IPN HTTPS, kiểm thử chữ ký và đối soát theo Phụ lục F. Cấu hình hiện tại từ chối provider khác mock. Không nhập thông tin ngân hàng hoặc khóa live.

## CI và quay lui

.github/workflows/quality.yml kiểm tra trên Linux, Docker SQL và Chromium. Job phát hành chỉ chạy thủ công từ main khi chọn publish. Phải bật bảo vệ môi trường demo và người duyệt trong GitHub trước khi sử dụng. Biến AZURE_WEBAPP_NAME, secrets AZURE_PUBLISH_PROFILE và VERCEL_DEPLOY_HOOK chỉ cấp trong môi trường đó. Tắt deploy tự động riêng nếu chưa được phép. Hook chỉ khởi động deploy, phải xác minh kết quả và smoke test qua HTTPS. Không chạy workflow này trong phiên bàn giao.

Theo dõi 5xx, p95, lỗi chờ khóa, lệch tiền, số thư FAILED, hold quá hạn, sao lưu và dung lượng. Khi có lỗi dừng nhận thay đổi, lưu log theo requestId, đối chiếu SQL, quay lại bản ứng dụng tương thích schema trước. Sửa tiếp bằng migration mới. Không ghi đè dữ liệu đã phát sinh. Lập lịch sao lưu riêng, khôi phục thử ở máy khác, đối chiếu số lượng và tổng tiền. Chưa đo SLA/RPO/RTO dài hạn. Xem [hướng dẫn App Service](https://learn.microsoft.com/en-us/azure/app-service/configure-language-nodejs).

Bản trải nghiệm 3.2: thư mục static photos chứa ảnh minh họa WebP; cấu hình rewrite Vercel loại trừ photos/ để không trả HTML thay cho ảnh. Migration 008 bổ sung dịch vụ mẫu, kiểm thử tại DB lab trước khi áp dụng demo. Xem docs/UPGRADE_3.2.md để cấu hình Gmail và Google, không bật Apple.

Bản 3.3 không đổi schema hoặc dependency. Nghiệm thu PMS theo docs/UPGRADE_3.3.md. Trước khi mở HTTPS cho mọi người, kiểm tra quyền, MFA, secrets, DB demo sạch, SMTP, log và giới hạn yêu cầu. Chỉ công khai giao diện khách thử; không chia sẻ mật khẩu nội bộ. Không thay QR demo bằng mã ngân hàng có thể thu tiền thật khi hệ thống vẫn cho phép giả lập thanh toán thành công.
