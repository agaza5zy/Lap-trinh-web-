# VNHotel 3.1
Kế hoạch theo Phụ lục I. Nghiệm thu riêng từng nhóm bằng lint, Vitest + Supertest trên SQL Server riêng, build và kiểm tra dữ liệu. Cuối cùng chạy Playwright.
1. Workspace, cấu hình, health, migration và seed lặp.
2. Phiên, OTP, tài khoản và Google.
3. Tìm phòng, lịch giá, giữ phòng, kiểm thử cạnh tranh.
4. Thanh toán mô phỏng, hủy, hoàn, outbox.
5. Quầy, lưu trú và dọn phòng.
6. Quản trị, cấu hình, đối soát.
7. Voucher, thay đổi, đánh giá, ca, báo cáo và nội bộ.
8. E2E, tải, bảo mật, CI, bàn giao.
Apple: chưa cấu hình, không nghiệm thu live.

GĐ 1 PASS ESLint, 2 test, build. Migration 001 và seed x2 trên cả hai DB SQL Express. Docker chưa cài.

GĐ 2 PASS lint, 4 test và build sau sửa trùng tài khoản. Google live SKIPPED_MISSING_CREDENTIALS. Chưa kiểm đủ các nhánh OAuth.

GĐ 3 PASS lint, 6 test, build. SQL Express song song 201 và 409, idempotency, IDOR, hết hạn. Kiểm thử đang tập trung API, UI tích hợp trước E2E.

GĐ 4 PASS lint, 8 test, build. Ba kênh, lặp IPN nội bộ, ký sai, tiền muộn khi còn phòng, duyệt hoàn và mốc hủy. Chưa kiểm hết ngoại lệ.

GĐ 5 PASS lint, 9 test và build. Quầy tạo đơn, nhận, dịch vụ, thu tiền, trả, kiểm phòng bẩn và dọn. Chỉ lưu xác nhận giấy tờ mô phỏng.

GĐ 6 PASS lint, 10 test và build. Kiểm quyền, khóa, giá và danh sách phòng, thanh toán. Phần ảnh và UI được tích hợp sau.

GĐ 7 PASS lint, 12 test, build. Gồm đổi lịch, voucher, báo cáo, Excel, ca, phân phòng. Chưa nghiệm thu toàn bộ P1.

## Giai đoạn 8 và trạng thái bàn giao

Bản local đã chạy trên Windows qua SQL Server 2022 Express. Có các trang riêng cho 4 vai trò. Playwright dùng bản Vite build và máy chủ Express thật. Có workflow CI và phát hành thủ công, cấu hình Vercel, hướng dẫn Azure, OpenAPI, kiểm thử backup/restore và tải. Ảnh kiểm tra giao diện được lưu trong docs. Xem TESTS.md để biết chính xác các ca đã chạy.


## Bản cập nhật 007

- SQL Server lưu lịch sử nguồn cung phòng từ khi nâng cấp. Dữ liệu ban đầu phản ánh trạng thái tại lúc nâng cấp. Các thay đổi trước mốc này có thể làm báo cáo cũ chênh lệch. Có 292 cột trong DATA.md.
- Quầy bắt buộc mở ca trước khi thu. Tra cứu theo ca, tìm đơn trên tất cả các trang trong phạm vi quyền, xem sổ thu của ca. Khi chuyển phòng nhân viên, hệ thống hoàn tác toàn bộ nếu đích đã đầy.
- Admin chỉnh tên khách sạn, phương thức mô phỏng và chính sách nhận sớm, trả muộn. Đơn lưu phiên bản chính sách. Web giữ 15 phút, thu mô phỏng 100%, thuế bằng 0 theo phạm vi đồ án.
- Có đối soát định kỳ và theo yêu cầu. Cảnh báo nội bộ hỗ trợ theo dõi giao dịch thiếu sự kiện, thu dư, yêu cầu hoàn và lỗi thư. Có thể thử gửi lại và đánh dấu xử lý khi nguyên nhân đã hết.
- Có xác thực lại cho thao tác nhạy cảm, xuất dữ liệu cá nhân JSON, theo dõi yêu cầu riêng tư và ghi lần đăng nhập sai theo tài khoản trong SQL. Đã tách câu truy vấn sang repositories. OpenAPI mô tả 105 thao tác trên 93 đường dẫn, một số phản hồi vẫn dùng kiểu đối tượng tổng quát.
- Lịch chọn ngày tiếng Việt trên thanh tìm kiếm. Số phòng khả dụng từng ngày trong cả tháng được tính trong một truy vấn. Khi đặt, hệ thống vẫn kiểm tra lại cùng một phòng trống suốt kỳ ở.
- Đã chạy lint, 29 kiểm thử API và nghiệp vụ, build và 4 kịch bản trên Edge. Xem TESTS.md để phân biệt bằng chứng từng lượt.

## Giới hạn nghiệm thu

Google dùng thử với token ký trong kiểm thử. Đăng nhập Google thật, SMTP và Azure Blob cần cấu hình riêng. Apple và VNPAY sandbox là tùy chọn chưa tích hợp. Giao dịch hủy ở cổng mô phỏng lưu FAILED. Chênh lệch tăng khi đổi lịch được mô phỏng trong giao dịch đổi lịch.

Chưa chạy Docker, CI GitHub, Azure hoặc Vercel. Cần thay host mẫu khi triển khai. Chưa có đánh giá bảo mật độc lập hoặc bằng chứng cho từng biến thể của toàn bộ TC. Bản này chỉ dành cho đồ án.

## Nâng cấp trải nghiệm 3.2

- Mở rộng UI khách hàng với hình ảnh minh họa AI, danh mục dịch vụ lấy từ API, tóm tắt giá, stepper, thanh toán QR/MoMo/VNPAY bằng mã thử; phiếu đặt phòng in PDF và bản đồ theo tầng.
- Thêm migration 008 chỉ bổ sung dịch vụ vào DB đã seed; giữ nguyên checksum 001–007. Seed mới có thêm ba dịch vụ.
- Outbox kiểm tra mỗi phút, mẫu email dễ đọc, tương thích payload cũ. Hướng dẫn đúng chế độ nhận OTP SMTP hoặc console.
- Review hiển thị điểm trung bình trên danh sách hiện có và trạng thái đã gửi. Google OIDC đã có từ 3.1, cần thông tin OAuth; Apple tiếp tục tắt.
- Lint, build, OpenAPI, kiểm thử thông báo Node đều PASS trên môi trường xây dựng. Kiểm thử SQL Server thật, tất cả kịch bản Playwright với API thật và kiểm thử tải: SKIPPED_MISSING_CREDENTIALS (không có DB Windows của chủ dự án). SMTP và OAuth trực tiếp: SKIPPED_MISSING_CREDENTIALS. Azure/Vercel chưa phát hành.
- Kiểm tra lại tại máy chủ dự án theo docs/UPGRADE_3.2.md, không xóa dữ liệu để thử nghiệm.
- Chromium headless với API mock: PASS trang chủ/ảnh/dịch vụ, thanh toán ba kênh, trạng thái thành công/thất bại ở 1280px và 390px. Không xác nhận việc ghi dữ liệu SQL thật. Hướng dẫn cài mới và script cập nhật bảo toàn .env được đóng gói.
- Vitest chọn lọc: PASS hai test độc lập reject real mode và policy boundaries; hai test tích hợp tương ứng được bỏ qua vì không có SQL.

## 3.3 · Giao diện PMS nghiệp vụ

- Admin: sidebar phân nhóm, báo cáo tổng quan và biểu đồ, trạng thái trực quan, tìm kiếm/làm mới danh sách. Không thay đổi các quyền quản trị.
- Desk: bảng đơn có bộ lọc trạng thái qua API, tìm kiếm và phân trang; lịch lễ tân và quản lý ca hiển thị số liệu từ server.
- Clean: lọc theo tầng, tình trạng phòng và vệ sinh, hiển thị màu, làm mới và thao tác phù hợp với phân công.
- Cả ba vai trò có menu thu gọn trên màn hình nhỏ. Giao diện khách hàng 3.2 giữ nguyên.
- API GET /bookings nhận status tùy chọn qua Zod, SQL tham số hóa và áp dụng trước khi phân trang/đếm, giữ kiểm tra quyền sở hữu. Không có migration hay dependency mới.
- PASS: ESLint, Vite build, OpenAPI 105 operations, 2 test email, 3 test Vitest độc lập, UI mock 9/9 (3 vai trò × 3 kích thước); UI khách hàng mock 2/2. SQL Server và API thật, toàn bộ E2E, SMTP/Google live: chưa chạy do không có môi trường/credentials của chủ dự án. Chưa triển khai Azure/Vercel. Thanh toán mock, không nhận tiền thật.

## 3.4 · Gọn giao diện, chuẩn bị GitHub

- Bỏ thanh thông báo đầu trang; thay bằng ghi chú trải nghiệm dưới bộ tìm phòng và chân trang. Giữ cảnh báo rõ tại thanh toán và phiếu, không đưa QR cá nhân vào dự án.
- Không đổi API, database, migration, dependency hoặc chế độ thanh toán. Đóng gói toàn bộ nguồn, không chứa .env/node_modules/dist, tài liệu GitHub và script cập nhật 3.3.
- PASS lint, build, UI mock khách 2/2 và PMS 9/9. Chưa chạy lại SQL/E2E thực, chưa triển khai Azure/Vercel hoặc QR thật.

## 2026-12-30 – Trải nghiệm chuyển khoản 5.000 ₫
- Tách riêng khoản chuyển tiền ngoài hệ thống với thanh toán phòng mock; migration bổ sung 009 (không sửa migration đã áp dụng); mặc định tắt.
- Admin upload ảnh QR, bật/tắt riêng, xác nhận/ghi nhận hoàn thủ công và audit; không gửi tiền tự động.
- Kiểm thử: lint PASS; Vite build PASS; 2 tests tuyến nghiệp vụ với DB mock PASS. SKIPPED_MISSING_CREDENTIALS: SQL Server thực, test tích hợp toàn bộ, Azure/Vercel và giao dịch thật chưa chạy.

## 2026-12-30 – Tích hợp QR trải nghiệm tại bước thanh toán đơn
- Dùng lại ExperiencePanel cho BANK_QR và MOMO trên /payment/result, liên kết bookingId; giữ trang trải nghiệm riêng và QR do Admin quản lý.
- Chỉ hiển thị QR thật sau đồng ý; 5.000 ₫ tách khỏi giá phòng mô phỏng, không xác nhận hoặc hoàn tiền tự động. VNPAY giữ mock.
- Giữ token cũ trong trình duyệt; không hiển thị lượt gắn với đơn khác ở đơn hiện tại. Có thể quay lại /experience để xử lý lượt cũ.
- PASS: lint, build, 5 kiểm thử UI Chromium với API mock, 3 kiểm thử API experience với DB mock. SKIPPED_MISSING_CREDENTIALS: SQL thật, live OAuth, cloud deployment, chuyển tiền thực; không thay đổi backend.

## 2026-12-30 – Bỏ luồng thanh toán giả lập ở giao diện khách
- Luồng trực tiếp từ đơn sang QR BIDV/MoMo 5.000 ₫; bỏ tạo payment mock, nút mô phỏng và giá phòng ở checkout khách. Liên kết cũ vẫn tương thích; không đổi API, SQL, QR hoặc quyền truy cập.
- Giữ nghiệp vụ mô phỏng nội bộ và cơ chế hết hạn đơn; đối soát chuyển khoản độc lập, không giả xác nhận giao dịch hay xác nhận lưu trú.
- PASS lint, build, 9 kiểm thử UI với API mock, 3 kiểm thử API experience với DB mock. Đã cập nhật bài kiểm thử E2E đặt phòng/hủy đơn theo giao diện mới; chưa chạy E2E SQL thực, deploy cloud, chuyển khoản thật (SKIPPED_MISSING_CREDENTIALS).

## 2026-12-30 – 3.5 QR theo đơn
- Tạo mã QR theo đơn khách mới, xác thực chủ đơn, giá cố định 5.000 VND; gửi báo chuyển không thay trạng thái nhận tiền.
- Admin đối chiếu amount/ref; giao dịch đến muộn không phục hồi đơn hết hạn. Ghi nhận hoàn thủ công riêng.
- Bỏ mục Trải nghiệm QR và luồng mô phỏng mới; giữ lịch sử. Migration 010 không reset QR, không xóa dữ liệu, không thay Google OAuth.
- Kiểm thử unit API và Playwright mock API đã chạy; SQL Server local 1433 không kết nối nên bộ tích hợp DB chưa đạt.

## 2026-12-31 – Phục hồi kết nối Azure SQL
- Loại bỏ việc cache Promise bị reject; dùng chung kết nối đang thiết lập, thử lại có giới hạn với lỗi tạm thời và ghi log mã lỗi không chứa nội dung lỗi. Không retry truy vấn/giao dịch, không thay migration hoặc cấu hình Azure.
- PASS: 5 kiểm thử mô phỏng pool, lint, build. SKIPPED_MISSING_CREDENTIALS: tích hợp với Azure SQL thật và kiểm tra AutoPause/Resume sau deploy chưa chạy.

## 2026-12-31 – Nội dung và chính sách khách hàng
- Chỉnh trang chủ, chân trang và ba trang chính sách; không đổi giá, số phòng, danh mục dịch vụ, Backend, SQL, QR hay quy tắc nghiệp vụ. Giữ thông báo phạm vi trải nghiệm ngắn ở chân trang; thông tin ảnh và tiền thật trong điều khoản/bước giao dịch.
- PASS: lint, build, 3 kiểm thử giao diện chính sách và 4 kiểm thử QR với API mock. SQL thật và kiểm thử toàn hệ thống chưa chạy trong môi trường này; chưa triển khai Vercel.

## 2026-12-31 – Xác minh nhận phòng và phân phòng tại quầy
- Giữ khóa công suất phòng vật lý nội bộ theo toàn kỳ, che số phòng trước check-in, chỉ công bố phòng chính thức khi xác minh thành công. Lễ tân xác nhận danh tính giả lập, mã đơn và OTP từ email xác minh chủ tài khoản; chọn phòng sạch, đúng hạng và khả dụng toàn kỳ còn lại. Không lưu thông tin giấy tờ thật.
- Thêm migration 011 (arrival_email, arrival_challenges), không sửa/xóa migration hay dữ liệu cũ. QR đã đối soát được check-in/check-out mô phỏng, không nhận tiền phòng hay cung cấp lưu trú thật. Quyền lợi thực tế không được bảo đảm bằng bản demo.
- PASS: lint, build, 17 kiểm thử API/pool với mock (7 test mới về nhận phòng); OpenAPI 119 operations. SQL Server thực không có kết nối local, chưa chạy migration 011 trên Azure, chưa thử SMTP thực và chưa triển khai.
- PASS: 8 Playwright kiểm thử giao diện với API mock (gồm luồng lễ tân mới và hồi quy QR/chính sách). Chromium hệ thống thiếu binary; đã chạy lại thành công với Chromium local có sẵn.
