# VNHotel 3.5 · Đồ án Lập trình Web

**ĐỒ ÁN – KHÔNG CUNG CẤP LƯU TRÚ. Mỗi đơn mới có khoản kiểm thử 5.000 ₫ chuyển khoản thật, đối soát và hoàn thủ công.**

Cập nhật hiện hành: [hướng dẫn triển khai thanh toán QR theo đơn](docs/QR_BOOKING_DEPLOY.md). Những mục phiên bản cũ bên dưới là lịch sử, không còn áp dụng cho đơn mới.

Ứng dụng quản lý một khách sạn tại Đà Lạt. Dữ liệu đến từ SQL Server 2022. Một đơn cho một phòng, giữ 15 phút. Giờ Việt Nam, giá nguyên VNĐ. Chỉ nhập dữ liệu thử, không dùng giấy tờ tùy thân thật hoặc mã ngân hàng.

## Mở trên máy Lenovo hiện tại

Thư mục chứa README là gốc dự án. Máy đã có DB local và DB test riêng. Giữ nguyên .env. Nếu đã chạy, mở [VNHotel](http://localhost:5173). Nếu chưa chạy, mở **Start-VNHotel.cmd** từ File Explorer. Tệp này ưu tiên Node 24 đã chuẩn bị ở thư mục work bên cạnh dự án, sau đó mới dùng Node trên PATH. Không chạy hai bản cùng cổng. Nhấn Ctrl+C trong cửa sổ đang chạy để dừng.

Mật khẩu demo được sinh riêng trên từng máy. Mở tệp .env trong trình soạn thảo cá nhân, tìm đúng tên biến trong bảng. Không chia sẻ tệp, không dán mật khẩu vào báo cáo, không gửi ảnh màn hình chứa mã hoặc khóa. Đăng nhập bằng tên tài khoản.

| Username | Vai trò | Tên biến mật khẩu |
|---|---|---|
| guest1, guest2 | Khách đã xác minh | SEED_GUEST1_PASSWORD, SEED_GUEST2_PASSWORD |
| desk | Lễ tân | SEED_DESK_PASSWORD |
| clean | Buồng phòng | SEED_CLEAN_PASSWORD |
| admin | Quản trị | SEED_ADMIN_PASSWORD |

Đăng ký mới hoặc khôi phục mật khẩu dùng OTP chỉ in tại terminal backend local. Nếu đang dùng bản xem trước tự động, mở Start-VNHotel.cmd để chuyển sang terminal riêng trước khi yêu cầu OTP. Chờ dòng thông báo VNHotel xuất hiện rồi tải lại trang. Nếu đã yêu cầu OTP trước khi mở terminal, đợi 60 giây rồi gửi lại mã. Không chuyển log này lên hệ thống thu thập log. Mã có hiệu lực 5 phút. Chờ 60 giây giữa hai yêu cầu mã, tối đa 5 yêu cầu mỗi giờ mỗi tài khoản.

## Cài từ mã nguồn trên máy mới

Cần Git, Node.js 24 LTS, npm 11. Mở terminal tại thư mục có package-lock.json. Chọn **một** trong hai cách dưới đây. Chỉ dùng SQL Server dành riêng cho học tập. Kiểm tra cổng 4000, 5173. Tránh dùng địa chỉ 127.0.0.1 cho trang web vì origin được đặt là localhost.

### Cách 1 · SQL Server 2022 Developer qua Docker Compose

Cần Docker có chế độ Linux containers và hỗ trợ ảnh SQL Server x64. Xem điều khoản SQL Server Developer trong docker-compose.yml trước khi chạy. Mở cổng SQL trên loopback 1433. Dữ liệu lưu trong volume.

```sh
npm ci
npm run setup
docker compose up -d --wait
npm run db:migrate
npm run db:seed
npm run dev
```

### Cách 2 · Windows SQL Express

Cần dịch vụ SQLEXPRESS đang chạy, Microsoft ODBC Driver 17 for SQL Server x64 và tài khoản Windows được tạo database riêng. Adapter mssql/msnodesqlv8 dùng xác thực Windows. Không bật TCP công khai. Với tên instance khác, đặt DB_SERVER đúng trong .env trước bước migrate.

```powershell
npm.cmd ci
npm.cmd run setup -- --windows
npm.cmd run db:migrate
npm.cmd run db:seed
npm.cmd run dev
```

Setup chỉ tạo .env khi chưa có, tạo tên mới VNHotel_Lab_ theo sau bởi 8 chữ số hex. SEED_CONFIRM phải khớp tên này. Không thay cấu hình bằng tên CSDL có sẵn. Migration tự tạo DB local mới nếu cần, lưu checksum, từ chối schema lạ. Seed chỉ chạy theo lệnh riêng ở local và bỏ qua nếu đã có phòng. Không thay mật khẩu đã lưu bằng cách chỉnh .env rồi seed lại. Không xóa volume để xử lý lỗi.

Truy cập [trang chủ](http://localhost:5173), [kiểm tra SQL qua proxy](http://localhost:5173/api/v1/health/ready). Nếu lỗi hãy kiểm tra cổng, dịch vụ SQL, phiên bản Node và driver. Nếu không chạy được npm.ps1, dùng npm.cmd trên Windows. Nếu Docker và SQL khác chiếm chung cổng, dùng SQL Express hoặc đổi cổng host trong compose và DB_PORT tương ứng. Không mở cổng SQL ra Internet.

## Kịch bản trình diễn

1. Đăng nhập guest1. Chọn ngày sau ít nhất 4 ngày để thử hoàn toàn phần. Chọn phòng, xem lịch, nhập WELCOME10 và bấm Áp dụng. Xác nhận dữ liệu thử và giữ phòng.
2. Chọn QR, MoMo hoặc VNPAY. Mô phỏng thất bại rồi vào chi tiết đơn để tạo giao dịch khác. Mô phỏng thành công. In phiếu từ chi tiết đơn. QR chỉ chứa chuỗi thử nghiệm.
3. Xem trước số tiền hoàn, nhập lý do và xác nhận hủy. Đăng nhập admin, mở Hoàn tiền, duyệt hoặc từ chối kèm lý do. Kiểm tra Giao dịch, Báo cáo và Nhật ký.
4. Đăng nhập desk, vào Ca của tôi, mở ca. Chọn Tạo đơn hộ và đổi ngày nhận sang hôm nay. Dùng dữ liệu thử. Nhận phòng, thêm dịch vụ, thu đủ, trả phòng và đóng ca. ID phòng ở sơ đồ khác số phòng trên biển cửa.
5. Đăng nhập clean, chọn tầng, tìm phòng cần dọn. Cập nhật Đang dọn, Sạch và Đã kiểm tra. Dùng Báo hỏng để ghi nhận sự cố. Admin tạo lịch bảo trì bằng ID phòng nếu không vướng đơn.
6. Trong Admin, kiểm tra phòng 101–120 là nội bộ. Phân phòng nhân viên theo ID. Cập nhật giá, chính sách hoặc dịch vụ bằng các biểu mẫu. Ngày kết thúc giá được tính cả ngày đó, ngày kết thúc lưu trú và bảo trì không chiếm đêm.

## Kiểm thử

Chỉ dùng cấu hình local mặc định, MFA tắt, Google tắt và email console. Các bài kiểm thử dùng DB có hậu tố _Test, giữ lại giao dịch thử. Không chạy đồng thời nhiều bộ trên cùng DB. Dùng lệnh sau sau khi đã cài đặt. Edge có sẵn trên Windows được ưu tiên. Máy khác cần Chromium của Playwright.

```sh
npm run db:test
npm run check
npx playwright install chromium
npm run test:e2e
npm run test:load
npm run openapi
```

Playwright chạy bản build trên localhost 5174 và API 4001. Bộ test có khoảng chờ 61 giây để tuân thủ giới hạn IP. Test tải tạo phiên thử và giữ phòng ngắn trong DB test rồi cho các hold đó hết hạn. Chỉ khi cần kiểm tra restore trên SQLEXPRESS với sqlcmd, chạy `node apps/api/restore-test.js --test-db`. Mỗi lượt tạo thêm một .bak và DB khôi phục riêng, không ghi đè. Dự trù dung lượng đĩa.

## Cấu trúc và bàn giao

- [Đặc tả](docs/SPEC.md) và [quyết định thiết kế](docs/DESIGN.md).
- [Frontend](apps/web/src), [API](apps/api/src), [migration](apps/api/migrations) và [seed](apps/api/seeds).
- [OpenAPI](apps/api/openapi.yaml), [kiểm thử](docs/TESTS.md), [bảo mật](docs/SECURITY.md), [tiến độ và giới hạn](docs/PROGRESS.md).
- [Cấu hình triển khai và OAuth](docs/DEPLOY.md). Chưa phát hành công khai. Không bật cổng tiền thật.


- [Từ điển 262 cột SQL](docs/DATA.md) · [Ảnh trang chủ](docs/trang-chu.jpg) · [Giao diện di động](docs/dien-thoai.jpg).


## Trình diễn bản 007

1. Nếu nâng cấp từ bản 006, dừng máy chủ và chạy npm run db:migrate tại thư mục gốc trước khi khởi động lại. Giữ nguyên .env. Máy đã cập nhật 007 có thể mở ứng dụng ngay.
2. Khách chọn ngày nhận và trả trong lịch, tối đa 30 đêm. Chọn hạng phòng, xem giá và đặt thử. Dùng một trong ba kênh mô phỏng. Tại tài khoản cá nhân có thể xuất dữ liệu JSON của chính mình.
3. Lễ tân mở ca trước khi thu tiền. Khi trả phòng, kiểm tra dư nợ và dịch vụ. Buồng phòng nhận nhiệm vụ dọn. Cuối ca đối chiếu sổ thu và số tiền khai báo.
4. Admin xem cảnh báo, đối soát, báo cáo và thiết lập kênh thanh toán. Sau 5 phút ứng dụng có thể yêu cầu nhập lại mật khẩu. Dùng dữ liệu giả khi thuyết trình.
5. Xem [sơ đồ nghiệp vụ](docs/FLOWS.md) và [phạm vi kiểm thử](docs/TESTS.md). Tệp nén có mã nguồn và cấu hình mẫu. Mật khẩu cục bộ, cơ sở dữ liệu đang chạy, ảnh tải lên và thư viện cài đặt riêng được loại khỏi tệp nén.

## Bản nâng cấp trải nghiệm 3.2

Đọc [hướng dẫn cập nhật an toàn trên máy đang chạy](docs/UPGRADE_3.2.md) trước khi sao chép mã. Migration 008 chỉ thêm dịch vụ mẫu, giữ nguyên 001–007 và cơ sở dữ liệu hiện tại. Ảnh phòng minh họa bằng AI; thanh toán mô phỏng 3 kênh; phiếu in/lưu PDF; bản đồ trạng thái phòng; đánh giá thật từ dữ liệu lưu trú; SMTP/Google cần cấu hình riêng. Apple không triển khai. Không đẩy .env lên Git.

## Bản 3.3 · PMS quản trị, lễ tân và buồng phòng

Đọc [hướng dẫn cập nhật 3.3](docs/UPGRADE_3.3.md). Không có migration mới hoặc dependency mới; giữ nguyên dữ liệu 3.2. Giao diện nghiệp vụ phân nhóm, bộ lọc đơn từ server, sơ đồ phòng có bộ lọc, báo cáo và quản lý ca được cải thiện. Website vẫn là mô phỏng, chưa phát hành và không nhận tiền thật.

## Bản 3.4 · Giao diện gọn, chuẩn bị đưa lên GitHub

Bỏ thanh thông báo đầu trang; giữ ghi chú trải nghiệm dưới tìm phòng và chân trang, giữ cảnh báo tại thanh toán và phiếu. Không thay đổi backend, database, package dependencies hoặc provider thanh toán. Xem [hướng dẫn cập nhật và GitHub](docs/UPGRADE_3.4.md).

### Trải nghiệm QR 5.000 đồng (tùy chọn, đối soát thủ công)
Phạm vi mới theo yêu cầu chủ đồ án: chuyển khoản tự nguyện ngoài hệ thống, tách khỏi thanh toán phòng mock và doanh thu PMS. Không có giao dịch thật do website thực thi, không có API ngân hàng. Migration 009 bổ sung bảng riêng; mặc định tắt. Admin tải QR gốc trong /experience-admin (không commit QR), xác minh người nhận bằng app ngân hàng rồi chủ động bật. Người dùng mở /experience, đồng ý, nhận mã, chuyển đúng 5.000 ₫ và báo đã chuyển. Admin kiểm tra sao kê, ghi mã giao dịch nhận và sau khi thực sự hoàn trả thì ghi mã hoàn. Không xác nhận từ ảnh chụp hoặc lời khai. Xem docs/EXPERIENCE_QR.md.

### QR trải nghiệm ngay tại bước thanh toán đơn
Ở `/payment/result?id=...`, nếu chọn chuyển khoản ngân hàng hoặc MoMo, khách có thể tự nguyện nhận QR thật 5.000 ₫ sau khi xác nhận hiểu đây là đồ án. QR lấy từ cấu hình Admin hiện có và mã lượt được liên kết với đơn. Không chuyển theo giá phòng mô phỏng; khách có thể bỏ qua trải nghiệm và quay lại đơn. Không hỗ trợ VNPAY trong luồng khách hàng. Cập nhật giao diện này không cần đổi backend, migration, biến môi trường hoặc tải lại QR.

### Luồng khách hàng chỉ còn QR trải nghiệm (2026-12-30)
- Từ chi tiết đơn, khách mở `/payment/result?booking=ID` để chọn BIDV/MoMo. Không tạo bản ghi payment mô phỏng mới, không hiển thị giá phòng tại trang QR, QR giả, nút giả lập thành công/thất bại hoặc lựa chọn VNPAY. Các liên kết payment cũ của khách cũng chuyển sang luồng QR này.
- Giá phòng ở các trang thông tin chỉ là giá tham khảo; khoản 5.000 ₫ tự nguyện được đối soát/hoàn thủ công. Đơn giữ phòng minh họa có thể hết hạn theo chính sách cũ; không ảnh hưởng trạng thái hoặc việc hoàn khoản trải nghiệm. Không xác nhận lưu trú.
- Giữ nguyên API, SQL, ảnh QR, dữ liệu cũ và nghiệp vụ nội bộ nhân viên. Chỉ triển khai lại Vercel.

## 3.5 – Thanh toán QR theo từng đơn
- Đơn mới chỉ dùng QR BIDV/MoMo, 5.000 ₫ cố định; tạo một mã chuyển khoản theo đơn, không có QR giả/nút giả lập.
- Admin xác nhận đúng giao dịch trên ứng dụng ngân hàng và ghi nhận hoàn thủ công. Không tự nhận tiền.
- Migration 010 chỉ thêm cột và index, giữ nguyên dữ liệu 009, ảnh QR, Google OAuth và cấu hình deploy. Xem docs/QR_BOOKING_DEPLOY.md.

### Azure SQL Serverless: phục hồi kết nối

Backend không giữ Promise kết nối đã thất bại. Lỗi kết nối tạm thời được thử lại một lần sau 2 giây; nếu SQL vẫn đang thức dậy, yêu cầu tiếp theo có thể tạo kết nối mới. Không tự chạy lại câu SQL hoặc giao dịch đã bắt đầu. Kiểm tra `/api/v1/health/ready` và log mã lỗi nếu 503 kéo dài. Giữ nguyên AutoPause; không cần migration hay sửa cấu hình.

### Nội dung khách hàng và chính sách lưu trú

Trang chủ giữ danh mục và giá hiện có, không lặp thông báo kiểm thử dưới bộ lọc hoặc danh mục dịch vụ. Điều khoản giới thiệu VNHotel là mô hình giả định; hình ảnh minh họa và phạm vi giao dịch QR được giải thích ở Điều khoản và bước giao dịch. Chính sách nhận/trả phòng và tỷ lệ hoàn tiền phòng đọc từ API để đồng nhất với cấu hình của Admin. Chính sách này là nội dung thử nghiệm, không phải chính sách của cơ sở kinh doanh thật.

### Nhận phòng xác minh OTP (migration 011)

- Khách chọn hạng phòng và khoảng lưu trú. DB vẫn giữ một phòng kỹ thuật liên tục theo từng đêm để khóa công suất, nhưng API không công bố số phòng trước check-in. Lễ tân chọn phòng sẵn sàng đúng hạng khi khách đến; backend kiểm tra lại toàn bộ thời gian còn lại, bảo trì, vệ sinh và khách đang ở dưới khóa giao dịch.
- Khi nhận phòng, nhập mã đặt phòng, họ tên người lưu trú chính và khách đi cùng, xác nhận đã đối chiếu danh tính. Chỉ dùng giấy tờ/thông tin giả lập trong đồ án; không lưu ảnh hoặc số CCCD. Quyền hạn Admin/Lễ tân được kiểm tra tại server.
- OTP gửi tới email đã xác minh của **chủ tài khoản đặt phòng**, lưu snapshot tại thời điểm đặt. Đặt hộ: chủ tài khoản xác nhận quyền nhận phòng cho người có tên trong đơn. Email không khớp, tài khoản bị khóa, SMTP chưa bật, đơn chưa xác nhận hoặc ngoài kỳ lưu trú đều không thể bypass. Đơn cũ chỉ được dùng nếu email đặt phòng khớp email đang xác minh. Không tự thay đổi email cũ.
- OTP riêng cho từng booking, HMAC với OTP_HMAC_KEY và nonce, 6 số, 5 phút, 5 lần thử mỗi mã, chờ 60 giây và tối đa 5 lượt gửi/giờ/đơn. Dùng một lần; cấp lại mã vô hiệu mã trước; ghi audit không chứa OTP. Check-in, phân phòng, khách lưu trú và tiêu thụ OTP cùng giao dịch.
- QR 5.000 VND chỉ là khoản trải nghiệm; các đơn QR đã được Admin đối soát có thể thực hành check-in/check-out, không cấp quyền lưu trú thật và không thu tiền phòng. Không thay đổi danh mục, giá, SMTP, Google OAuth hay tài khoản nhận tiền.
- Azure: sao lưu trước, chạy Apply-Arrival-Azure.sql bằng SQL admin trên VNHotel_Lab_a1b2c3d4 (không seed/reset), xác nhận migration 011, sau đó deploy backend từ cùng commit rồi frontend. Backend mới cần migration 011 để readiness hoạt động. Kiểm tra /api/v1/health/ready và thử OTP với tài khoản test do chính bạn kiểm soát; không cần chuyển tiền thật để kiểm thử tự động.
- Local: dùng npm run db:migrate cho DB local đã khởi tạo; không chạy seed trên dữ liệu đang sử dụng.
