# VNHotel 3.5 – Thanh toán theo đơn bằng QR thật (5.000 VND)
Ngày cập nhật: 30/12/2026. **Đồ án không cung cấp lưu trú.** Chỉ khoản 5.000 VND là tiền thật; giá phòng niêm yết là giá tham khảo không thu. Người tham gia tự quyết định có tạo và thanh toán đơn không. Chủ tài khoản tự kiểm tra và hoàn tiền ngoài website.

## Thay đổi
- Xóa menu Trải nghiệm QR và luồng thanh toán mô phỏng khỏi checkout. Mỗi đơn mới có một thanh toán BIDV hoặc MoMo; không VNPAY, không QR giả, không nút mô phỏng. Trang /experience chỉ tra cứu lượt cũ bằng token đã lưu; không tạo lượt mới, không hiển thị QR.
- Checkout dùng ảnh thật đã tải vào experience_settings; chọn phương thức một lần cho mỗi đơn; hệ thống sinh mã chuyển khoản duy nhất. Vì ảnh QR tĩnh, người dùng cần tự nhập chính xác 5.000 VND và mã nội dung trên ứng dụng ngân hàng. Kiểm tra người nhận trước khi chuyển. Không có kết nối ngân hàng/webhook tự động. Admin chỉ bấm xác nhận sau khi đối chiếu thực tế đúng số tiền, mã chuyển khoản, phương thức và mã giao dịch. Nhập số tiền thực tế và tham chiếu. Không tin ảnh chụp hoặc nút báo của khách.
- Đơn giữ 15 phút trước khi báo chuyển. Báo đúng hạn gia hạn 24h chờ Admin; báo muộn vẫn ghi nhận để đối soát nhưng không tự phục hồi đơn. Khi Admin xác nhận đúng tiền và đơn còn hiệu lực, đơn CONFIRMED. Khi đã chuyển mà hết hạn/hủy, Admin vẫn có thể ghi nhận và hoàn thủ công. Hoàn/từ chối đơn đang hiệu lực cũng giải phóng phòng. Không tự hoàn tiền.
- Lịch sử payments/refunds và lượt QR cũ giữ nguyên; không nhập giá phòng vào sổ tiền thật. Báo cáo doanh thu mô phỏng chỉ tính lịch sử. Admin xem các chuyển khoản mới và cũ có nhãn riêng. Không nhận đặt lưu trú, không thu tiền quầy/tạo đơn hộ mới; người thử tạo đơn bằng tài khoản CUSTOMER. Đổi ngày/thu tiền mô phỏng đã ngừng. Các màn quản lý phòng/ca và lịch sử vẫn giữ.
- Google Login, Azure App Settings, Vercel rewrite và ảnh QR không thay đổi. Không sửa .env, không seed lại, không cập nhật 001–009.

## A. Trước khi cập nhật
1. Tắt nhận chuyển khoản tại Admin /experience-admin để không phát sinh khoản mới trong lúc triển khai. Đối soát các giao dịch đang chờ, sao lưu bằng cơ chế backup Azure SQL hiện có. Không xóa database. Không chụp hoặc chia sẻ secrets.
2. Kiểm tra Git clone đúng repository. Bản vá dựa trên bản VNHotel_QR_Only_Checkout_Update.zip mới nhất có trong workspace; không phải bản clone đã đối chiếu trực tiếp với GitHub. Nếu máy có thay đổi chưa commit hoặc mã mới hơn, sao lưu/so sánh trước khi ghi đè.
3. Đọc nội dung ZIP. Chỉ gồm các file thay đổi, không có .env, ảnh QR, thông tin tài khoản ngân hàng, dữ liệu người dùng hoặc node_modules.

## B. Nâng cấp SQL Azure trước
- Dùng SSMS, kết nối tài khoản SQL admin đã dùng migration 009. Chọn đúng database **VNHotel_Lab_a1b2c3d4** trên thanh database. Mở file Apply-QR-Checkout-Azure.sql trong gói, nhấn Execute (không chạy riêng vài dòng).
- Kết quả Messages: SUCCESS hoặc Already applied; Results TotalRooms dự kiến 400, HasBIDV=1 và HasMoMo=1 nếu ảnh đã có, version 010_booking_qr_checkout.sql. enabled có thể 0 do bạn đã tắt. Script transaction và kiểm tra migration 009, không sửa dữ liệu cũ, không thay ảnh QR; chỉ thêm 2 cột BIT default 0, kiểm booking_id, unique index mỗi đơn mới một giao dịch.
- Nếu SQL báo lỗi, dừng deploy, không xóa bảng/không đổi tên database tùy tiện. Sao chép thông báo lỗi đã che thông tin riêng tư.
- Không chạy db:seed hoặc khởi tạo lại database. SQL Server thật chưa được kiểm thử từ workspace; xác nhận migration trên bản sao trước khi chạy production.

## C. Cập nhật GitHub/Vercel (PowerShell trên Windows)
Tải ZIP vào thư mục Downloads\Lap_trinh_web, không giải nén vào một thư mục con mới của repo. Kiểm tra branch và trạng thái trước.

```powershell
Set-Location "$HOME\Downloads\VNHotel-QR-update"
git status --short
git pull --ff-only origin main
git log -1 --oneline
$zip = "$HOME\Downloads\Lap_trinh_web\VNHotel_Real_QR_5000_Per_Booking_Update.zip"
Test-Path -LiteralPath $zip -PathType Leaf
```

Chỉ tiếp tục nếu Git sạch (không có dòng thay đổi) và Test-Path True. Giải nén sau khi sao lưu. Kiểm tra git diff, không commit secret.

```powershell
Expand-Archive -LiteralPath $zip -DestinationPath (Get-Location).Path -Force -ErrorAction Stop
git status --short
git diff --stat
git diff --check
git add -- README.md Apply-QR-Checkout-Azure.sql apps/api apps/web/src docs e2e
git diff --cached --stat
git commit -m "Use real 5000 VND QR checkout per booking"
git push origin main
```

Mở Vercel Deployments: đợi bản Production tương ứng commit Ready. Không sửa rewrite hoặc env. Có thể mất đồng bộ tạm thời frontend/backend, nên giữ QR tắt cho đến khi cả hai cập nhật. Không bật nhận tiền khi một bản chưa deploy xong.

## D. Azure backend (Azure Cloud Shell Bash)
Dùng cùng repo và App Service đã triển khai. Đóng gói gốc workspace như bản trước (root package.json và apps/api/src); không upload .env, secrets hoặc node_modules Windows. Kiểm tra Node 24, nếu Cloud Shell không có runtime tương thích hãy dùng quy trình build Linux đã dùng trước đó thay vì đổi runtime production tùy tiện.

```bash
cd ~/VNHotel-deploy
git status --short
git pull --ff-only origin main
git log -1 --oneline
node --version
```

Chỉ khi clone sạch, commit đúng, Node 24:
```bash
set -e
tmp=$(mktemp -d)
mkdir "$tmp/package"
git archive HEAD package.json package-lock.json .npmrc apps/api/package.json apps/api/src apps/web/package.json | tar -x -C "$tmp/package"
(
  cd "$tmp/package"
  npm ci --omit=dev
  zip -qr "$tmp/backend.zip" .
)
az webapp deploy --resource-group vnhotel-rg --name vnhotel-dalat-api-2026 --src-path "$tmp/backend.zip" --type zip
```

Giữ startup command và cấu hình Azure hiện có. Không chạy source setup hoặc db:seed trên Azure. Nếu deploy thất bại, giữ nhận tiền tắt và xem log đã che secrets.

## E. Kiểm tra trực tuyến trước khi mở cho giảng viên
```bash
curl -fsS https://lap-trinh-web-topaz.vercel.app/api/v1/health/ready
curl -fsS https://lap-trinh-web-topaz.vercel.app/api/v1/config/public | jq '{authProviders,bookingPaymentAmount,demoPaymentsEnabled,paymentOptions}'
```
Kỳ vọng ready ok, Google true (nếu cấu hình trước đó đã bật), amount 5000, demoPaymentsEnabled false, BIDV/MOMO manual-qr. Nếu 503 kiểm migration 010. Không gửi secret, token hoặc cookie.
1. Đăng nhập Admin, mở https://lap-trinh-web-topaz.vercel.app/experience-admin. Hai ảnh phải còn "Đã có ảnh". Chỉ bật sau khi quét kiểm tra đúng người nhận, mã hỗ trợ số tiền 5.000 và mã nội dung; không cần tải lại ảnh.
2. Mở trình duyệt ẩn danh, đăng nhập Google bằng tài khoản test đã được phép, hoàn thiện hồ sơ nếu cần. Chọn phòng, đặt đơn. Thanh điều hướng không có Trải nghiệm QR, checkout hiện 5.000 ₫, không phải 800.000 ₫. Chưa đồng ý không được tạo QR.
3. Tạo QR BIDV hoặc MoMo; xác minh ở ứng dụng ngân hàng trước khi chuyển. Mỗi đơn chỉ chuyển một lần. Nút Tôi đã chuyển khoản chỉ chuyển status REPORTED, không xác nhận tiền. Nếu thực hiện giao dịch thật, tự thực hiện từ điện thoại của bạn/giảng viên khi đồng ý, không gửi OTP.
4. Admin kiểm tra ứng dụng ngân hàng, đúng 5.000 và mã nội dung, nhập mã tham chiếu rồi xác nhận. Mở lại đơn kiểm tra status. Hoàn thực tế qua ứng dụng ngân hàng, sau đó nhập tham chiếu hoàn và xác nhận trên website. Không bấm khi chưa nhận/hoàn thực tế. Đối chiếu từng phương thức bằng hai đơn khác nhau nếu cần.
5. Thử bằng tài khoản khác không đọc được QR/đơn của người đầu tiên. Đơn cũ vẫn tồn tại nhưng không thanh toán mới; báo cáo lịch sử không lẫn 5.000 VND. Nếu xảy ra lỗi, tắt QR và xử lý tiền đã chuyển trước, không quay lui phần mềm cũ một cách mù quáng vì phần mềm cũ không hiểu đơn 010. Không rollback database hay reclassify dữ liệu mới.

## Kiểm thử tại workspace
- npm run lint: PASS; npm run build: PASS.
- npx vitest run apps/api/tests/experience.test.js: 5/5 PASS với SQL repository giả lập, kiểm quyền, fixed amount, idempotency, report, admin, late, legacy.
- Playwright e2e/experience-payment.spec.js: 4/4 PASS trên Chromium với API giả lập, không dùng tiền thật.
- npm test đã chạy: bộ tích hợp không kết nối localhost:1433, do đó chưa xác minh SQL migration/DB tích hợp hay giao dịch thật. Thêm qr-checkout.integration.test.js để chạy trên DB _Test, không chạy đối với production.
- Chạy lại với SQL Server test đã cấu hình: npm run db:test, npm test, npm run test:e2e và npm run openapi. Không công khai nhận tiền trước khi kiểm tra thực tế.
