Phiên bản 3.1 — ĐỒ ÁN LẬP TRÌNH WEB (bản dùng để lập trình) — 30/12/2026

Tài liệu dùng làm cơ sở phân tích, thiết kế hệ thống, lập trình, kiểm
thử và nghiệm thu. Bản này hoàn thiện đặc tả 1.0 (7 trang), thống nhất
với hướng React + Node.js + SQL Server + Azure App Service Linux +
Vercel của dự án VNHotel, bổ sung quy mô 400 phòng từng được yêu cầu.
Đây là yêu cầu mục tiêu, chưa phải kết quả kiểm tra mã nguồn hoặc dịch
vụ thực tế.

# 0. Chỉ dẫn bắt buộc cho AI lập trình

Đọc mục này trước. Mục tiêu là xây mới toàn bộ dự án VNHotel
(greenfield) từ tài liệu này, chạy được trên máy cá nhân mà không cần
bất kỳ khóa dịch vụ bên ngoài nào.

- Phạm vi của bản 3.1 là đồ án môn học, không kinh doanh và không thu tiền thật. Phụ lục K chốt phương án thanh toán mô phỏng, Google OAuth thật khi cấu hình, Apple tùy chọn và chế độ demo trực tuyến.
- Thứ tự ưu tiên tuyệt đối: Phụ lục K > mục 0 > Phụ lục A–J > mục 1–17. Mọi nội dung về thanh toán thật, production thương mại, yêu cầu bắt buộc VNPAY/Apple hoặc email thật ở bản trước được thay bằng quyết định ở K.

- Các yêu cầu về “CSDL hiện có”, khảo sát schema và migration dữ liệu cũ
  chỉ áp dụng nếu chủ dự án đưa mã nguồn hoặc CSDL cũ. Khi đó phải dừng
  lại hỏi, tuyệt đối không DROP, TRUNCATE hay seed đè.

- Làm theo từng giai đoạn ở Phụ lục I. Xong một giai đoạn phải chạy
  lint, test, build và báo kết quả thật rồi mới sang giai đoạn sau.

- Không viết TODO, hàm rỗng hoặc dữ liệu giả trong giao diện thay cho
  API. Chức năng chưa làm phải ghi rõ trong docs/PROGRESS.md.

- Không tự bịa khóa bí mật, tên gói hoặc API của nhà cung cấp; kiểm tra
  tài liệu chính thức. Không nói “đã kiểm thử” nếu chưa chạy.

- Giao diện tiếng Việt; tên biến, bảng, API và comment trong code bằng
  tiếng Anh.

# 1. Tổng quan và phạm vi

Website cho phép khách tìm phòng, đặt phòng, thanh toán và quản lý đơn;
hỗ trợ khách sạn quản lý phòng, khách lưu trú, vận hành, tài chính và
báo cáo.

| **Phạm vi**            | **Đặc tả**                                                                                                                                             |
|------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------|
| Một khách sạn          | Khách sạn mẫu VNHotel tại Đà Lạt, 400 phòng vật lý: 380 phòng kinh doanh, 20 phòng nhân viên không mở bán cho khách.                                   |
| Ngôn ngữ, tiền tệ      | Tiếng Việt; VNĐ; múi giờ Asia/Ho_Chi_Minh. Ngày lưu trú theo giờ địa phương, thời điểm sự kiện lưu UTC.                                                |
| Trong phạm vi          | Xác thực, OTP, phòng, lịch, giữ chỗ, booking, thanh toán, hoàn tiền, lễ tân, buồng phòng, Admin, báo cáo, bảo mật, triển khai.                         |
| Ngoài phạm vi hiện tại | Chuỗi nhiều khách sạn, ứng dụng native, tích hợp OTA, kế toán/thuế chuyên sâu, hóa đơn điện tử thật; có thể mở rộng sau.                               |
| Ưu tiên                | P0: tối thiểu cần thiết để thử nghiệm an toàn; P1: hoàn thiện chức năng; P2: mở rộng. Mọi chức năng đã cam kết phải nghiệm thu trước phát hành đầy đủ. |

## 1.1. Đối chiếu bản đặc tả gốc

| **Nội dung bản 1.0**               | **Bổ sung trong bản 2.0**                                                                        |
|------------------------------------|--------------------------------------------------------------------------------------------------|
| Vai trò người dùng, nhân viên, chủ | Tách lễ tân/buồng phòng; quyền theo đối tượng; khóa tài khoản, quản lý ca, nhật ký.              |
| 3 loại phòng mẫu                   | Đủ loại đơn/đôi, thường/cao cấp và phòng nhân viên; quy mô 400 phòng; quy tắc giá và tồn kho.    |
| Đăng nhập/đăng ký/quên mật khẩu    | Quy định OTP, xác minh email, Google/Apple, liên kết tài khoản, phiên và khôi phục.              |
| Đặt phòng/giữ 15 phút              | Xử lý giao dịch SQL Server, phòng cuối, hết hạn, giá đổi, đổi ngày và thanh toán tới muộn.       |
| Thanh toán, hủy                    | Hợp đồng webhook, trạng thái độc lập, đối soát, hoàn một phần và chống lặp.                      |
| CSDL và API sơ bộ                  | Mô hình logic, PK/FK/UQ, chỉ mục, dữ liệu lịch sử, API và mã lỗi.                                |
| Supabase/PostgreSQL, Vercel        | Thống nhất kiến trúc SQL Server, backend Azure Linux và Vercel frontend; bảo toàn CSDL hiện tại. |
| Kiểm thử chung                     | Tiêu chí chất lượng định lượng đề xuất, 30+ ca kiểm thử, go-live và rollback.                    |

# 2. Tác nhân và phân quyền

| **Vai trò**          | **Nhiệm vụ**                                                                                   |
|----------------------|------------------------------------------------------------------------------------------------|
| Khách chưa đăng nhập | Xem danh mục, tìm phòng, giá, lịch, chính sách; đăng ký, đăng nhập.                            |
| Khách hàng           | Đặt, thanh toán, xem/đổi/hủy đơn của mình, hồ sơ, đánh giá sau trả phòng.                      |
| Lễ tân               | Tạo đơn hộ, khách vãng lai, tìm đơn, check-in/out, đổi phòng, dịch vụ, thu quầy, đề nghị hoàn. |
| Buồng phòng          | Xem phòng/nhiệm vụ, cập nhật dọn phòng và báo hỏng; không xem tiền hoặc giấy tờ khách.         |
| Chủ/Admin            | Quản lý phòng, giá, nhân viên/quyền, chính sách, duyệt hoàn, đối soát, báo cáo, nhật ký.       |
| Dịch vụ ngoài        | Google/Apple, email, cổng thanh toán; chỉ giao tiếp qua API/protocol đã cấu hình.              |

## 2.1. Ma trận phân quyền

R: đọc; W: thay đổi; Own: dữ liệu của chính mình; —: không được phép.
Server phải kiểm tra quyền ở từng endpoint, không chỉ ẩn nút.

| **Chức năng**           | **Khách**   | **Lễ tân** | **Buồng phòng** | **Admin**     |
|-------------------------|-------------|------------|-----------------|---------------|
| Xem phòng/giá           | R           | R          | R phòng         | R/W           |
| Booking                 | Own         | R/W        | —               | R/W           |
| Check-in/out/đổi phòng  | —           | W          | —               | W             |
| Dọn/báo hỏng            | —           | R          | W               | R/W           |
| Thanh toán quầy/dịch vụ | —           | W          | —               | R/W           |
| Hoàn tiền               | Yêu cầu Own | Đề nghị    | —               | Duyệt         |
| Phòng/giá/voucher       | —           | R          | R phòng         | R/W           |
| Nhân viên, phân quyền   | —           | Ca mình    | Ca mình         | R/W           |
| Dữ liệu khách           | Own         | Cần thiết  | —               | Theo nhiệm vụ |
| Báo cáo/audit           | Đơn mình    | Ca mình    | —               | R/Xuất        |

BR-01: Nhân viên do Admin mời/tạo, không tự đăng ký; không tự sửa quyền.
Khi bị khóa, mọi phiên bị thu hồi. Không khóa/xóa Admin cuối cùng. Ghi
nhật ký thay đổi vai trò.

# 3. Danh mục 400 phòng và quy tắc lưu trú

Phân bổ dưới đây là đề xuất để có dữ liệu nhất quán, không phải số phòng
thực tế đã xác minh của một khách sạn cụ thể. Chủ dự án có thể điều
chỉnh trong Admin, nhưng 380 phòng kinh doanh và 20 phòng nhân viên là
tổng mục tiêu.

| **Loại phòng**        | **Số lượng** | **Sức chứa** | **Giá mẫu/đêm**      |
|-----------------------|--------------|--------------|----------------------|
| Đơn thường            | 110          | 1            | 400.000đ             |
| Đơn cao cấp           | 50           | 1            | 600.000đ             |
| Đôi thường            | 150          | 2            | 800.000đ             |
| Đôi cao cấp           | 70           | 2            | 1.200.000đ (đề xuất) |
| Tổng phòng kinh doanh | 380          | —            | —                    |
| Phòng nhân viên       | 20           | Theo bố trí  | Không mở bán         |
| Tổng toàn bộ          | 400          | —            | —                    |

- Phòng thường: giường đơn hoặc đôi, wifi, TV, máy lạnh; phòng cao cấp
  có tiện nghi nâng cấp, tủ lạnh, bồn tắm/view tùy cấu hình. Mỗi phòng
  có mã duy nhất, tầng, loại, sức chứa, ảnh/tiện nghi.

- BR-02: Khách đặt theo loại phòng; hệ thống gán phòng vật lý trống suốt
  kỳ lưu trú. Phòng nhân viên có is_sellable=false, không xuất hiện ở
  tìm kiếm, lịch công khai hoặc booking khách, vẫn quản lý nội bộ.

- BR-03: Check-in 14:00, check-out 12:00 mặc định. Ngày nhận không trước
  hôm nay; ngày trả phải sau ngày nhận; khoảng \[nhận, trả) cho phép
  khách mới nhận cùng ngày khách trước trả.

- BR-04: Tổng khách không vượt sức chứa. P0 một phòng/đơn; P1 nhiều
  phòng/đơn với bảng booking_items. Các phòng ngừng kinh doanh/bảo trì
  không được cấp.

- BR-05: Tình trạng vệ sinh khác trạng thái lưu trú và kinh doanh. Phòng
  cần dọn có thể đặt tương lai, nhưng không được check-in nếu chưa đáp
  ứng điều kiện.

- BR-06: Giá từng đêm theo ngày đặc biệt/ngày lễ \> cuối tuần \> giá cơ
  bản. Từ chối quy tắc trùng cùng ưu tiên, lưu snapshot giá.

- BR-07: Tổng tiền = tổng giá các đêm và phòng + dịch vụ/phụ phí +
  thuế/phí nếu cấu hình − giảm giá; giá VNĐ không âm, tính tại server,
  hiển thị trước xác nhận.

- BR-08: Voucher kiểm tra hạn dùng, lượt, loại phòng, đơn tối thiểu; giữ
  lượt đồng thời với hold; giải phóng khi hết hạn theo chính sách. Không
  dùng chồng voucher nếu chưa có quy tắc rõ.

# 4. Yêu cầu chức năng (FR)

## 4.1. Đăng ký, đăng nhập, tài khoản

| **Mã** | **Yêu cầu**                                                                                                                                                            | **Ưu tiên** |
|--------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-------------|
| FR-A01 | Đăng ký username, mật khẩu/xác nhận, họ tên, email, điện thoại, ngày sinh, đồng ý điều khoản. Kiểm tra dữ liệu cả client/server; email/username không trùng.           | P0          |
| FR-A02 | Xác minh email bằng OTP hoặc liên kết một lần; chưa xác minh không đặt/thanh toán; giới hạn gửi lại.                                                                   | P0          |
| FR-A03 | Đăng nhập username/password; thông báo chung khi sai, rate limit theo tài khoản/IP, tạm chặn khi vượt ngưỡng, audit sự kiện.                                           | P0          |
| FR-A04 | Google OAuth/OIDC: backend xác thực token, issuer/audience/expiry, state/nonce; định danh provider + sub.                                                              | P0          |
| FR-A05 | Apple Sign in: hỗ trợ email relay; cấu hình Services ID, return URL HTTPS, khóa server; tên/email có thể chỉ có lần đầu.                                               | P1          |
| FR-A06 | Lần đầu Google/Apple bổ sung username, tên, điện thoại, ngày sinh, điều khoản còn thiếu. Không tự liên kết tài khoản theo email trùng; yêu cầu xác thực chủ tài khoản. | P0/P1       |
| FR-A07 | Quên mật khẩu: nhập username/email, OTP email xác minh, nhập OTP, mật khẩu mới, thu hồi phiên cũ và thông báo.                                                         | P0          |
| FR-A08 | Hồ sơ, đổi mật khẩu, đăng xuất, đổi email phải xác minh email mới và thông báo email cũ; vô hiệu phiên khi cần.                                                        | P0          |
| FR-A09 | Admin mời/khóa/mở nhân viên, phân quyền; MFA cho Admin và tài khoản nhạy cảm trước vận hành thật.                                                                      | P0/P1       |
| FR-A10 | Yêu cầu xuất/sửa/xóa dữ liệu cá nhân; xử lý có kiểm soát, không xóa dây chuyền đơn/giao dịch cần lưu.                                                                  | P1          |

## 4.2. Quy tắc nhập liệu và OTP

| **Trường** | **Điều kiện đề xuất**                                                                                                                          |
|------------|------------------------------------------------------------------------------------------------------------------------------------------------|
| Username   | 4–30 ký tự chữ/số/gạch dưới; bỏ khoảng trắng đầu/cuối, so sánh không phân biệt hoa thường; duy nhất.                                           |
| Mật khẩu   | Tối thiểu 12 ký tự, hỗ trợ mật khẩu dài ít nhất 64 ký tự, không cắt ngầm, chặn mật khẩu phổ biến/rò rỉ theo khả năng; băm an toàn phía server. |
| Họ tên     | Bắt buộc, Unicode tiếng Việt, 2–100 ký tự, không giới hạn ASCII.                                                                               |
| Email      | Hợp lệ, duy nhất theo chuẩn hóa thận trọng; Gmail và Apple relay được chấp nhận.                                                               |
| Điện thoại | Việt Nam 10 số hoặc +84/E.164; mở rộng quốc tế nếu chốt.                                                                                       |
| Ngày sinh  | Hợp lệ; người đứng tên đủ 18 tuổi (đề xuất).                                                                                                   |
| Điều khoản | Ô không chọn sẵn; lưu phiên bản và thời điểm đồng ý. Không thu CCCD/hộ chiếu lúc đăng ký.                                                      |

OTP đề xuất: 6 chữ số ngẫu nhiên mật mã, hết hạn 5 phút, tối đa 5 lần
thử, gửi lại sau 60 giây, tối đa 5 yêu cầu/giờ/tài khoản và giới hạn IP
thích hợp. Lưu HMAC với khóa bí mật, mục đích, hạn, số lần thử, used_at;
mã mới vô hiệu mã cũ. Đúng OTP mới cấp quyền reset một lần, thời hạn
ngắn; thông báo yêu cầu khôi phục không tiết lộ tài khoản tồn tại.

Apple Account không phải một hộp thư OTP độc lập: dùng địa chỉ email đã
xác minh, gồm relay nếu nhận được. Nếu OAuth-only hoặc email không khả
dụng, xác thực lại qua provider và quy trình hỗ trợ có kiểm soát, không
bỏ qua xác minh.

## 4.3. Tìm kiếm, phòng và booking

| **Mã** | **Yêu cầu**                                                                                                                  | **Ưu tiên** |
|--------|------------------------------------------------------------------------------------------------------------------------------|-------------|
| FR-R01 | Tìm theo ngày nhận/trả, số khách; lọc loại, mức giá, tiện nghi, sức chứa; phân trang.                                        | P0          |
| FR-R02 | Chi tiết loại phòng: ảnh, mô tả, tiện nghi, sức chứa, giá, đánh giá, lịch tháng (quá khứ/còn/hết); không lộ khách đặt.       | P0          |
| FR-R03 | API availability tính phòng vật lý có thể cấp suốt kỳ ở, loại phòng kinh doanh; trả giá dự kiến và số lượng.                 | P0          |
| FR-B01 | Khách chọn phòng/ngày/số người, liên hệ, ghi chú, voucher/dịch vụ, xem giá tổng và chính sách trước xác nhận.                | P0          |
| FR-B02 | Server tính lại giá, giao dịch giữ phòng 15 phút, mã đơn duy nhất, expires_at; giá đổi phải xác nhận lại, hết phòng báo 409. | P0          |
| FR-B03 | Chọn online/tại quầy theo cấu hình; đơn tại quầy chỉ xác nhận khi đáp ứng điều kiện đặt cọc, bảo đảm; ghi công nợ.           | P0          |
| FR-B04 | Đơn của tôi: mã, trạng thái, lịch, giá, phiếu đặt phòng, giao dịch, lịch sử chỉ của chủ đơn.                                 | P0          |
| FR-B05 | Preview hủy, tính hoàn theo policy snapshot; xác nhận một lần, giải phóng phòng và lập refund.                               | P0          |
| FR-B06 | Đổi ngày: giữ/kiểm tra phòng mới, giá/chênh lệch, chỉ cập nhật khi bảo đảm; rollback giữ lịch cũ khi thất bại.               | P1          |
| FR-B07 | Đánh giá 1–5 sao sau checkout, một lần/đơn; Admin ẩn vi phạm có lý do.                                                       | P1          |
| FR-B08 | Email xác nhận, thanh toán, hủy, hoàn, đổi ngày, nhắc check-in/out; email lỗi không làm mất đơn.                             | P0/P1       |

## 4.4. Thanh toán

| **Mã** | **Yêu cầu**                                                                                                                                                       | **Ưu tiên** |
|--------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------|-------------|
| FR-P01 | Hỗ trợ QR/chuyển khoản ngân hàng, MoMo, VNPAY và thu tại quầy. MVP tích hợp một sandbox trước, các adapter còn lại hoàn thiện P1.                                 | P0/P1       |
| FR-P02 | Server tạo payment đúng số tiền đơn, VND, mã duy nhất, link/QR; không lưu thông tin thẻ/mật khẩu ngân hàng.                                                       | P0          |
| FR-P03 | Webhook/IPN kiểm chữ ký, merchant, mã giao dịch, số tiền, currency, timestamp/nonce nếu có; unique key chống lặp, transaction nhất quán. Return URL chỉ hiển thị. | P0          |
| FR-P04 | Pending/success/fail/expired; truy vấn provider khi mất webhook, timeout/retry giới hạn, không tạo thanh toán mới khi còn chưa rõ.                                | P0          |
| FR-P05 | Tiền tới muộn sau hold: kiểm tra lại tồn kho có khóa; nếu còn và hợp lệ thì xác nhận lại; nếu hết thì hoàn và báo khách.                                          | P0          |
| FR-P06 | Hỗ trợ nhiều giao dịch/đơn (thu thêm, hoàn một phần), tổng hoàn không vượt đã thu trừ hoàn; idempotency key, trạng thái riêng.                                    | P0/P1       |
| FR-P07 | Đối soát định kỳ provider và SQL; cảnh báo lệch tiền/webhook lỗi; có nhật ký xử lý, không sửa thành công tùy tiện.                                                | P1          |

## 4.5. Nhân viên

| **Mã** | **Yêu cầu**                                                                                            | **Ưu tiên** |
|--------|--------------------------------------------------------------------------------------------------------|-------------|
| FR-S01 | Dashboard khách đến/đi, đang ở, cần dọn, no-show; lọc theo ngày/ca.                                    | P0          |
| FR-S02 | Sơ đồ phòng theo tầng, loại; trạng thái lưu trú/vệ sinh/bảo trì; tìm mã, tên, điện thoại theo quyền.   | P0          |
| FR-S03 | Tạo đơn hộ, khách gọi điện/vãng lai; lưu nguồn, người tạo và liên hệ; dùng chung logic tồn kho.        | P0          |
| FR-S04 | Check-in: đối chiếu đơn, ngày, giấy tờ cần thiết, phòng sạch, điều kiện thu tiền; ghi thời điểm/actor. | P0          |
| FR-S05 | Check-out: dịch vụ, phụ phí, tiền thu, còn thiếu; thanh toán/phiếu; hoàn tất, phòng cần dọn.           | P0          |
| FR-S06 | Đổi phòng, nhận sớm/trả muộn, gia hạn; kiểm tra lịch, giá, lý do và lịch sử.                           | P1          |
| FR-S07 | Buồng phòng nhận nhiệm vụ, cập nhật đang dọn/đã dọn/kiểm tra; báo hỏng và đề xuất bảo trì.             | P1          |
| FR-S08 | Mở/đóng ca, tiền đầu ca, thu/chi, tiền đếm, chênh lệch, bàn giao; lịch sử không sửa tùy tiện.          | P1          |

## 4.6. Chủ/Admin

| **Mã** | **Yêu cầu**                                                                                                                                                        | **Ưu tiên** |
|--------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------|-------------|
| FR-M01 | CRUD loại phòng, phòng khách/nhân viên, ảnh, tiện nghi, sức chứa, bảo trì; không xóa phòng có lịch sử, dùng ngừng hoạt động.                                       | P0          |
| FR-M02 | Giá cơ bản, cuối tuần, lễ; lịch giá tránh trùng; không đổi giá đơn cũ.                                                                                             | P0          |
| FR-M03 | Quản lý voucher/dịch vụ thêm, hiệu lực, giới hạn và giá; giữ lịch sử.                                                                                              | P1          |
| FR-M04 | Quản lý khách, nhân viên/role/ca, khóa tài khoản, audit.                                                                                                           | P0/P1       |
| FR-M05 | Duyệt/từ chối hoàn có lý do, hoàn provider/quầy; đối soát và cảnh báo.                                                                                             | P0          |
| FR-M06 | Báo cáo doanh thu, hoàn, ròng, số đơn, công suất, tỷ lệ hủy, tiền ca, kênh/method; xuất Excel theo quyền.                                                          | P1          |
| FR-M07 | Cấu hình khách sạn, giờ check-in/out, chính sách hủy, phương thức tiền, email, thuế/phí; có version.                                                               | P0/P1       |
| FR-M08 | Quản lý đánh giá, ẩn vi phạm/phản hồi, ghi actor/lý do; không sửa lời khách.                                                                                       | P1          |
| FR-M09 | Quản lý 20 phòng nhân viên riêng: phân công người ở, thời gian, sức chứa, chuyển/trả phòng và bảo trì; không tạo doanh thu hoặc xuất hiện trên lịch bán công khai. | P1          |

# 5. Quy trình nghiệp vụ, trạng thái và ngoại lệ

## 5.1. Trạng thái đơn và điều kiện chuyển

| **Trạng thái booking** | **Điều kiện và chuyển tiếp**                                                                                  |
|------------------------|---------------------------------------------------------------------------------------------------------------|
| PENDING_PAYMENT        | Giữ 15 phút; → CONFIRMED khi nhận tiền/điều kiện tại quầy hợp lệ; → EXPIRED khi hết hạn; → CANCELLED khi hủy. |
| CONFIRMED              | → CHECKED_IN đủ điều kiện; → CANCELLED khi hủy; → NO_SHOW khi quá cutoff không đến; hợp lệ có thể đổi ngày.   |
| CHECKED_IN             | → COMPLETED khi trả phòng và xử lý công nợ; đổi phòng/gia hạn có kiểm tra.                                    |
| COMPLETED              | Kết thúc; đánh giá, đối soát; điều chỉnh tài chính bằng giao dịch riêng.                                      |
| CANCELLED              | Giải phóng lịch, refund theo chính sách; không tự khôi phục đơn.                                              |
| EXPIRED                | Hết giữ phòng, giải phóng; tiền muộn phải tái kiểm tra tồn kho hoặc hoàn.                                     |
| NO_SHOW                | Quá thời hạn không đến, giải phóng lịch còn lại theo chính sách; ghi giữ/hoàn tiền.                           |

| **Đối tượng** | **Trạng thái độc lập**                                                                 |
|---------------|----------------------------------------------------------------------------------------|
| Payment       | CREATED, PENDING, SUCCEEDED, FAILED, EXPIRED.                                          |
| Refund        | REQUESTED, APPROVED, REJECTED, PROCESSING, SUCCEEDED, FAILED.                          |
| Phòng         | ACTIVE/OUT_OF_SERVICE; lịch bảo trì theo room_blocks. Đang ở/đã đặt suy ra từ booking. |
| Vệ sinh       | CLEAN, DIRTY, CLEANING, INSPECTED; phân biệt với tồn kho.                              |

BR-09: Booking đã hủy không có nghĩa đã hoàn tiền; tất cả chuyển trạng
thái kiểm tra server, giao dịch và nhật ký. Dữ liệu tiền không được xóa;
điều chỉnh bằng giao dịch riêng.

## 5.2. UC-01 — Đăng ký và quên mật khẩu

Tác nhân: khách. Tiền điều kiện: khách có email truy cập được; hoặc tài
khoản muốn đặt lại mật khẩu.

- Khách nhập thông tin, server validation, chuẩn hóa và băm mật khẩu;
  tạo OTP xác minh.

- Khách nhập OTP, hệ thống kiểm mục đích, hạn, số lần thử, đánh dấu sử
  dụng; kích hoạt.

- Quên mật khẩu: yêu cầu theo username/email; phản hồi chung, gửi OTP
  nếu phù hợp; xác minh rồi chuyển trang đổi mật khẩu.

- Đặt mật khẩu mới, thu hồi các phiên cũ, thông báo email và trở về đăng
  nhập.

Ngoại lệ: dữ liệu trùng, mã sai/hết hạn/đã dùng, email lỗi hoặc mất truy
cập, quá giới hạn. Không tiết lộ tài khoản tồn tại. Hậu điều kiện: tài
khoản xác minh hoặc đổi mật khẩu thành công.

## 5.3. UC-02 — Đặt và thanh toán

- Khách chọn ngày, người, loại phòng; hệ thống hiển thị tồn kho và báo
  giá.

- Xác nhận liên hệ, voucher, chính sách; server tái định giá, giữ phòng
  trong transaction SQL, trả mã đơn và thời hạn.

- Server tạo payment, khách mở link/QR; trang kết quả truy vấn trạng
  thái server, không tin query string hoặc ảnh chuyển khoản.

- Webhook hợp lệ chuyển payment và booking trong transaction; email qua
  outbox; nhân viên thấy lịch đến.

- Nếu giá đổi, yêu cầu xác nhận lại; phòng đã hết trả 409; payment thất
  bại cho thử lại có kiểm soát; hold hết hạn giải phóng; webhook
  giả/trùng không ghi tiền; tiền tới muộn xử lý FR-P05.

## 5.4. UC-03 — Hủy, hoàn, đổi lịch

- Chủ đơn/nhân viên được quyền yêu cầu preview; server tính phí/hoàn
  theo snapshot và thời điểm server.

- Khi xác nhận, khóa đơn, kiểm trạng thái, hủy và giải phóng lịch trong
  transaction, tạo refund nếu cần; Admin duyệt theo cấu hình.

- Đổi ngày: kiểm lịch, giữ khoảng mới, tính chênh lệch; chỉ commit khi
  đủ điều kiện, thất bại rollback lịch cũ.

- Hiển thị lịch sử, trạng thái refund và thông báo. Nếu provider lỗi,
  giữ refund PROCESSING/FAILED để đối soát, không báo đã hoàn.

## 5.5. UC-04 — Nhận/trả phòng và buồng phòng

- Lễ tân tra mã, xác minh người đến, ngày, số người, phòng sạch, giấy tờ
  cần thiết và điều kiện thu tiền.

- Ghi check-in và số tiền; phòng đang có khách. Đổi/gia hạn có kiểm tra
  và audit.

- Kiểm kê dịch vụ, phụ phí, khoản đã thu, còn thiếu; thu/điều chỉnh và
  xuất phiếu khi check-out.

- Booking COMPLETED, phòng DIRTY; buồng phòng cập nhật CLEANING rồi
  CLEAN/INSPECTED; khách được đánh giá.

Ngoại lệ: khách đến sớm, phòng bẩn, vượt sức chứa, thiếu tiền, gia hạn
trùng đơn sau, no-show; không tự ghi đè booking.

## 5.6. Chính sách hủy và tài chính

| **Thời điểm hủy trước 14:00 ngày nhận** | **Tỷ lệ hoàn mẫu**             |
|-----------------------------------------|--------------------------------|
| Từ 72 giờ trở lên                       | 100% số tiền đủ điều kiện hoàn |
| Từ 24 đến dưới 72 giờ                   | 50% số tiền đủ điều kiện hoàn  |
| Dưới 24 giờ/không đến                   | 0%                             |
| Khách sạn chủ động hủy                  | 100% khoản khách đã trả        |

- BR-10: Chính sách phải hiện trước thanh toán, lưu snapshot; tính mốc
  theo giờ khách sạn. Chốt thuế/phí và dịch vụ được hoàn trước vận hành
  thật.

- BR-11: Tổng hoàn gồm đã hoàn và đang xử lý không vượt số tiền thực
  thu. Mọi điều chỉnh có lý do, actor, timestamp và mã giao dịch.

- BR-12: Doanh thu thực thu = tổng payment SUCCEEDED theo paid_at; tiền
  hoàn = tổng refund SUCCEEDED theo refunded_at; ròng = thực thu − hoàn.
  Công suất = phòng-đêm thực ở / phòng-đêm khách sạn có thể bán × 100%;
  không tính 20 phòng nhân viên. Phân biệt công suất thực tế với dự báo.
  Tỷ lệ hủy = đơn hủy / tổng đơn của tập/kỳ lọc đã xác định.

- BR-13: Admin cấu hình cutoff no-show, đặt cọc, tại quầy, nhận sớm/trả
  muộn, công nợ, thuế/phí; không hardcode chính sách chưa phê duyệt.

# 6. Chống đặt trùng và toàn vẹn giao dịch

Hai khoảng \[a,b) và \[c,d) trùng khi a \< d và b \> c. Phòng khách có
booking PENDING_PAYMENT chưa hết hạn, CONFIRMED, CHECKED_IN hoặc
room_blocks trong kỳ không được cấp. Không đủ phòng trả 409; không đồng
nhất số phòng trống từng ngày với phòng trống liên tục cả kỳ.

- Bắt đầu transaction SQL Server; kiểm ngày, người, giá, voucher, loại
  chỉ dành khách.

- Dùng sp_getapplock theo room_type_id với LockOwner=Transaction hoặc
  khóa dải phù hợp đã kiểm thử; kiểm tra mã trả về. Mọi thao tác
  cấp/đổi/gia hạn/bảo trì cùng quy ước khóa; nếu nhiều loại lấy khóa
  theo thứ tự cố định.

- Trong khóa, tìm phòng vật lý không trùng cả khoảng, tạo booking_items,
  giá từng đêm, hạn giữ và lượt voucher. Rollback khi lỗi/lock timeout.

- Commit trước khi gọi payment/email, không giữ transaction qua mạng.
  Lỗi tạo payment không được tạo booking trùng khi retry; sử dụng
  idempotency key.

- Job dọn hold chạy đề xuất mỗi phút, kiểm trạng thái trong transaction.
  Availability bỏ hold quá hạn ngay cả khi job trễ. Payment muộn phải
  khóa lại trước quyết định xác nhận.

- Kiểm tra bằng 2 phiên DB thực song song; UNIQUE(room_id, check_in,
  check_out) đơn thuần không ngăn các khoảng trùng. Có thể dùng bảng
  room_nights với khóa duy nhất (room_id, stay_date) cho các ngày đang
  chiếm nếu thiết kế phù hợp.

Tham chiếu kỹ thuật: Microsoft Learn, sys.sp_getapplock (Transact-SQL):
[<u>Xem tài liệu chính
thức</u>](https://learn.microsoft.com/en-us/sql/relational-databases/system-stored-procedures/sp-getapplock-transact-sql)

# 7. Kiến trúc và công nghệ

Bản 1.0 chọn Supabase/PostgreSQL + Vercel Functions. Bản 2.0 thống nhất
với hướng VNHotel từng triển khai: Vercel frontend, Node.js backend trên
Azure App Service Linux, SQL Server. Không dùng hai CSDL làm nguồn chính
cùng lúc nếu chưa có thiết kế tích hợp. Kiểm tra stack và schema mã
nguồn trước migration.

| **Thành phần**   | **Công nghệ và nhiệm vụ**                                                                                                          |
|------------------|------------------------------------------------------------------------------------------------------------------------------------|
| Frontend         | HTML/CSS/JavaScript, React + Vite, React Router, có thể Tailwind, React Hook Form/Zod, TanStack Query, react-day-picker, Recharts. |
| Backend          | Node.js + Express hoặc framework thực tế hiện có; REST JSON; schema validation; RBAC; nghiệp vụ, giao dịch và job.                 |
| Database         | SQL Server hiện có hoặc Azure SQL tương thích sau đánh giá; giao dịch, PK/FK, index, migration có version.                         |
| Xác thực         | Username/password server, Google/Apple OAuth/OIDC, OTP email, phiên và thu hồi.                                                    |
| Kho ảnh          | Azure Blob Storage hoặc kho đối tượng hiện có; metadata SQL; hạn upload và quyền truy cập.                                         |
| Thanh toán/email | Adapter backend, payment sandbox, webhook HTTPS, outbox/retry.                                                                     |
| Deploy           | Git/GitHub, Vercel frontend, Azure App Service Linux backend, SQL riêng, HTTPS, monitor.                                           |

Luồng: trình duyệt → Vercel React → HTTPS API Azure → SQL Server.
Backend ↔ OAuth, email, payment, kho ảnh. Cổng thanh toán → webhook API
Azure. Browser không kết nối SQL hay giữ secret.

## 7.1. Cấu trúc thư mục dự kiến

| **Thư mục**                        | **Trách nhiệm**                                                                 |
|------------------------------------|---------------------------------------------------------------------------------|
| frontend/src/pages, components     | Trang công khai/khách/lễ tân/Admin và UI dùng chung.                            |
| frontend/src/features, lib         | auth, room, booking, payment; API client, cache, validation.                    |
| backend/src/routes, controllers    | REST /api/v1, schema request/response, middleware.                              |
| backend/src/services, repositories | Nghiệp vụ, transaction, SQL tham số hóa, adapter.                               |
| backend/src/middleware, jobs       | Xác thực/RBAC, rate limit, error, expiry, outbox, đối soát.                     |
| database/migrations, seeds         | Migration tăng dần; seed riêng test, kiểm tra integrity.                        |
| tests, docs, .github/workflows     | Unit/integration/E2E, OpenAPI, CI/CD, runbook, .env.example không giá trị thật. |

# 8. Mô hình cơ sở dữ liệu logic SQL Server

Đây là mô hình cần đối chiếu với schema hiện tại trước khi triển khai.
PK: khóa chính; FK: khóa ngoại; UQ: duy nhất. Dùng nvarchar tiếng Việt;
decimal(19,0) hoặc kiểu tiền chính xác; date cho ngày ở và datetime2 UTC
cho sự kiện; không float cho VNĐ.

| **Bảng**                                    | **Trường chính, khóa và quy tắc**                                                                                                                                                                          |
|---------------------------------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| users                                       | id PK, username_normalized UQ, email_normalized UQ, password_hash nullable OAuth-only, full_name, phone, birth_date, email_verified_at, status, timestamps.                                                |
| roles, user_roles                           | roles(id PK, code UQ); user_roles(user_id FK, role_id FK, PK ghép).                                                                                                                                        |
| oauth_identities                            | id PK, user_id FK, provider, provider_subject UQ kết hợp, email_at_link, linked_at.                                                                                                                        |
| auth_challenges                             | id PK, user_id FK, purpose, otp_hmac, expires_at, attempts, used_at.                                                                                                                                       |
| sessions                                    | id PK, user_id FK, session/refresh hash, expires_at, revoked_at, created_at.                                                                                                                               |
| consents                                    | id PK, user_id FK, policy_version, consent_type, accepted_at, withdrawn_at nullable.                                                                                                                       |
| room_types                                  | id PK, name, category, capacity CHECK \>0, base_price CHECK \>=0, description, is_active, is_sellable.                                                                                                     |
| rooms                                       | id PK, room_type_id FK, room_number UQ, floor, operational_status, housekeeping_status, rowversion.                                                                                                        |
| room_images, amenities, room_type_amenities | image(id, room_type_id FK, url, alt, sort_order); amenities(id, name UQ); bảng nối PK ghép.                                                                                                                |
| room_blocks                                 | id PK, room_id FK, start_date, end_date CHECK end\>start, reason, status, created_by.                                                                                                                      |
| price_rules                                 | id PK, room_type_id FK, date range, priority, price CHECK \>=0, is_active; ngăn quy tắc cùng ưu tiên trùng.                                                                                                |
| bookings                                    | id PK, code UQ, user_id FK nullable vãng lai, guest_name/phone/email, source, check_in/out, guest_count, status, expires_at, subtotal, discount, total, currency, policy_snapshot, created_by, rowversion. |
| booking_items                               | id PK, booking_id FK, room_id FK, room_type_id FK, check_in/out, guest_count, status; check_out \> check_in.                                                                                               |
| booking_nightly_rates                       | id PK, booking_item_id FK, stay_date, unit_price; UQ(item_id, stay_date).                                                                                                                                  |
| booking_status_history                      | id PK, booking_id FK, from_status, to_status, actor_id, reason, changed_at.                                                                                                                                |
| payments                                    | id PK, booking_id FK, method/provider, amount CHECK \>0, currency, provider_ref, idempotency_key, status, paid_at, created_by; UQ theo provider/ref khi có; UQ idempotency theo phạm vi.                   |
| payment_events                              | id PK, provider, event_key, received_at, processing_status, payment_id nullable FK, payload đã che; UQ(provider,event_key).                                                                                |
| refunds                                     | id PK, payment_id FK, amount CHECK \>0, reason, requested_by, approved_by, status, provider_ref, idempotency_key UQ, refunded_at.                                                                          |
| services, booking_services                  | services(id PK, name, price, status); booking_services(id PK, booking_id FK, service_id FK, quantity CHECK \>0, unit_price snapshot, created_by).                                                          |
| vouchers, voucher_redemptions               | voucher(id PK, code UQ, type/value, max_discount, min_total, starts/ends, usage_limit, is_active); redeem(id, voucher_id, booking_id, state, expiry), UQ voucher/booking.                                  |
| reviews                                     | id PK, booking_id FK UQ, user_id FK, rating CHECK 1–5, comment, visibility, moderation_reason, created_at.                                                                                                 |
| guest_stays                                 | id PK, booking_item_id FK, guest_name, giấy tờ tối thiểu cần, checkin_at, checkout_at, recorded_by; bảo vệ dữ liệu nhạy cảm.                                                                               |
| staff_room_assignments                      | id PK, room_id FK (chỉ phòng nhân viên), staff_id FK, start_date, end_date, status; tránh vượt sức chứa.                                                                                                   |
| housekeeping_tasks                          | id PK, room_id FK, assigned_to FK nullable, status, note, started_at, completed_at.                                                                                                                        |
| shifts, cash_movements                      | shift(id PK, staff_id FK, opened/closed_at, opening/count_cash, variance); movement(id PK, shift_id FK, payment_id FK nullable, signed_amount, reason, created_at).                                        |
| notifications_outbox                        | id PK, channel, template, recipient, booking_id nullable, status, attempts, next_retry_at, dedup_key UQ.                                                                                                   |
| hotel_settings                              | id PK, setting_key UQ, value, version, updated_by/at; policy_history hoặc version JSON.                                                                                                                    |
| audit_logs                                  | id PK, actor_id nullable, action, target_type/id, result, correlation_id, timestamp, metadata đã che; hạn chế truy cập.                                                                                    |

## 8.1. Quan hệ và ràng buộc

- users 1–N bookings/oauth_identities; users N–N roles; room_types 1–N
  rooms; rooms 1–N booking_items, room_blocks; bookings 1–N
  items/payments/services/history; payments 1–N refunds/events; bookings
  0–1 review.

- Chỉ mục: users(username/email normalized), bookings(user_id,
  created_at), bookings(status, expires_at), booking_items(room_id,
  check_in, check_out, status),
  room_blocks(room_id,start_date,end_date), payments(booking_id,status),
  payment_events(provider,event_key), audit_logs(created_at,actor_id).
  Kiểm execution plan theo tải.

- FK mặc định NO ACTION cho booking/tài chính; soft delete/ngừng hoạt
  động danh mục, không cascade xóa lịch sử. Ràng buộc CHECK ngày/số
  tiền/số lượng, filtered unique index với ref nullable, rowversion
  chống cập nhật đè.

- Với 400 phòng: kiểm số 380 is_sellable và 20 nội bộ khi nhập đầu tiên
  (không tạo lại nếu đã có). Admin chỉ thay đổi phân bổ theo phê duyệt,
  không đổi phòng đang có đơn sang nội bộ.

- Migration: khảo sát schema cũ, backup/restore thử, thêm bảng/cột
  trước, backfill từng lô, kiểm tra count/FK và chỉ mục rồi constraint.
  Không DROP/TRUNCATE/seed đè CSDL thực tế.

# 9. Hợp đồng API REST

Tiền tố /api/v1, JSON UTF-8. Public: công khai; Own: chủ đối tượng;
Staff: lễ tân; HK: buồng phòng; Admin. Route ghép dưới đây là danh sách
thiết kế; OpenAPI cần mô tả schema chi tiết trong phát triển.

| **Method / path**                                            | **Nghiệp vụ**             | **Quyền**                |
|--------------------------------------------------------------|---------------------------|--------------------------|
| POST /auth/register; /verify-email; /resend                  | Đăng ký/xác minh          | Public giới hạn          |
| POST /auth/login; /logout; /refresh                          | Phiên                     | Public/phiên             |
| GET /auth/:provider/start; GET/POST /auth/:provider/callback | Google/Apple, state/nonce | Public kiểm tra          |
| POST /auth/forgot; /verify-otp; /reset                       | Quên mật khẩu             | Public giới hạn          |
| GET/PATCH /me; POST /me/change-password                      | Hồ sơ/đổi mật khẩu        | Own                      |
| POST /me/privacy-requests                                    | Yêu cầu dữ liệu/xóa       | Own                      |
| GET /rooms; /rooms/:id                                       | Danh mục và chi tiết      | Public                   |
| GET /availability; POST /quotes                              | Tồn kho, báo giá          | Public                   |
| POST /bookings; GET /bookings                                | Tạo/xem danh sách         | Own/Staff                |
| GET /bookings/:id                                            | Chi tiết                  | Own/Staff/Admin          |
| POST /bookings/:id/cancel-preview; /cancel                   | Tính hủy/xác nhận         | Own/Staff/Admin          |
| POST /bookings/:id/change-preview; /change                   | Đổi lịch/báo giá          | Own/Staff/Admin          |
| POST /bookings/:id/payments; GET /payments/:id               | Tạo/truy vấn tiền         | Own/Staff/Admin          |
| GET /payments/vnpay/ipn; POST /payments/webhook/:provider    | IPN, verify chữ ký        | Provider                 |
| POST /bookings/:id/checkin; /checkout; /assign-room          | Vận hành/đổi phòng        | Staff/Admin              |
| POST /bookings/:id/services; /cash-payments                  | Dịch vụ/tiền quầy         | Staff/Admin              |
| POST /payments/:id/refunds; POST /refunds/:id/approve        | Đề nghị/duyệt             | Staff/Admin; duyệt Admin |
| GET /staff/dashboard; /staff/room-map                        | Sơ đồ và lịch             | Staff/Admin              |
| GET /housekeeping/tasks; PATCH /housekeeping/tasks/:id       | Nhiệm vụ                  | HK/Admin                 |
| POST /bookings/:id/reviews; GET /rooms/:id/reviews           | Đánh giá                  | Own/Public GET           |
| GET/POST/PATCH /admin/room-types; /rooms; /price-rules       | Quản lý phòng/giá         | Admin                    |
| GET/POST/PATCH /admin/vouchers; /services; /staff            | Danh mục/nhân sự          | Admin                    |
| GET/POST/PATCH /admin/staff-room-assignments                 | Phân phòng nhân viên      | Admin                    |
| GET /admin/customers; /payments; /refunds                    | Tra cứu/đối soát          | Admin                    |
| GET /admin/reports; /reports/export; /audit                  | Báo cáo/audit             | Admin                    |
| GET/PATCH /admin/settings                                    | Cấu hình version          | Admin                    |
| GET /health/live; /health/ready                              | Health monitor            | Monitor                  |

## 9.1. Request/response và mã lỗi

- Availability nhận checkIn, checkOut YYYY-MM-DD, guests, quantity,
  roomTypeId tùy chọn; trả roomTypeId, availableCount toàn kỳ,
  estimatedTotal, currency và thời điểm báo giá.

- POST bookings nhận quoteId (hoặc dữ liệu kỳ ở để server tính lại),
  roomTypeId, quantity, guests, guestContact, voucherCode,
  policyVersion; Idempotency-Key header. Trả 201 với bookingId, code,
  status, total, currency, expiresAt. Không tin total từ client.

- Webhook raw body tùy provider, xác minh chữ ký trước xử lý; khóa chống
  lặp, lưu event/payment/booking nhất quán, phản hồi theo protocol.

- Phân trang page/pageSize (tối đa đề xuất 100) hoặc cursor, filter/sort
  allowlist. Error JSON có code, message, requestId, không trả stack,
  SQL hoặc bí mật.

| **HTTP**    | **Ý nghĩa**                                                          |
|-------------|----------------------------------------------------------------------|
| 200/201/204 | Thành công, tạo mới, không body                                      |
| 400/422     | Dữ liệu/điều kiện nghiệp vụ sai                                      |
| 401/403/404 | Chưa xác thực/không quyền/không tồn tại; có thể 404 tài nguyên riêng |
| 409         | Xung đột lịch, giá, voucher, trạng thái hoặc version                 |
| 429         | Vượt giới hạn, Retry-After nếu phù hợp                               |
| 500/503     | Lỗi nội bộ/dịch vụ tạm không khả dụng; requestId đối chiếu           |

# 10. Sitemap và giao diện

| **Route**                                        | **Yêu cầu**                                                                             |
|--------------------------------------------------|-----------------------------------------------------------------------------------------|
| /, /rooms, /rooms/:id                            | Tìm kiếm, phòng, ảnh, tiện nghi, giá, lịch, CTA đặt.                                    |
| /login, /register, /verify-email                 | Username/password, Google/Apple, form, điều khoản, OTP.                                 |
| /forgot-password, /reset-password                | Định danh, OTP, mật khẩu mới, đếm chờ gửi lại.                                          |
| /booking, /payment/result                        | Thông tin, giá/policy, thời hạn, QR/link, trạng thái đang xác minh/thành công/thất bại. |
| /my-bookings, /my-bookings/:id, /profile         | Đơn, phiếu, lịch sử, hủy/đổi, đánh giá, hồ sơ.                                          |
| /staff, /staff/bookings, /staff/room-map         | Lịch đến/đi, đặt hộ, check-in/out, thu quầy.                                            |
| /housekeeping, /housekeeping/tasks               | Nhiệm vụ dọn, trạng thái, báo hỏng, không lộ PII/tiền.                                  |
| /admin, /admin/rooms, /admin/pricing             | KPI, phòng, loại, bảo trì, ảnh, giá.                                                    |
| /admin/staff, /admin/customers, /admin/reports   | Nhân viên/vai trò, ca, khách, báo cáo/export.                                           |
| /admin/payments, /admin/refunds, /admin/settings | Đối soát, hoàn, chính sách, audit.                                                      |
| /policy, /privacy, /terms, /403, /404            | Chính sách và trạng thái lỗi.                                                           |

Mỗi màn hình có loading/empty/error/success/retry khi phù hợp; chống gửi
lặp, xác nhận thao tác hủy/hoàn/khóa; form có nhãn/lỗi theo trường, bàn
phím và focus. Lịch/trạng thái không chỉ dùng màu. Mobile 360 px, tablet
768 px, desktop 1366 px không tràn ngang (bảng có cuộn hợp lý).

# 11. Bảo mật và quyền riêng tư

| **Mã** | **Yêu cầu kiểm soát**                                                                                                                                                                            |
|--------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| SEC-01 | Argon2id/bcrypt với tham số được hiệu chỉnh, salt qua thư viện; không lưu password thô. Rate limit login, OTP, thông báo chung, mã reset một lần.                                                |
| SEC-02 | Phiên hết hạn, luân chuyển/thu hồi refresh khi login/đổi quyền/logout/reset/khóa; ưu tiên Secure, HttpOnly cookie, SameSite phù hợp, CSRF và CORS rõ ràng. Không lưu token dài hạn localStorage. |
| SEC-03 | OAuth/OIDC kiểm token issuer/audience/expiry, state, nonce, PKCE nếu phù hợp; callback allowlist; không tự link theo email.                                                                      |
| SEC-04 | RBAC và quyền sở hữu mọi ID/query/command; chống IDOR, mass assignment bằng allowlist; quyền ít nhất cho user/role/DB.                                                                           |
| SEC-05 | SQL tham số hóa, schema validation, XSS output encoding/sanitize, CSP, header an toàn, giới hạn request/body, chống CSRF.                                                                        |
| SEC-06 | HTTPS bắt buộc frontend/API/callback, TLS DB xác thực chứng chỉ; không trustServerCertificate production; CORS allowlist không wildcard kèm credential.                                          |
| SEC-07 | Secret SQL, OAuth, payment, email ở Azure App Settings/Key Vault; frontend chỉ API URL công khai; .env không commit, rotate khi lộ, không log bí mật.                                            |
| SEC-08 | Ảnh xác minh MIME/kích thước (đề xuất 5MB), decode kiểm nội dung, tên ngẫu nhiên, không executable; giới hạn quyền upload.                                                                       |
| SEC-09 | Webhook verify chữ ký/mã/tiền/currency, chống replay, idempotency; hạn chế endpoint tiền, tách đề nghị/duyệt hoàn khi có thể.                                                                    |
| SEC-10 | Audit login, quyền, sửa giá, booking/check-in/out, payment/refund/export; actor, target, result, requestId, thời điểm; không ghi OTP/token/PII thô.                                              |
| SEC-11 | Dữ liệu giấy tờ chỉ thu khi nhận phòng nếu cần; hạn chế quyền, mã hóa trường nhạy cảm phù hợp. Chính sách mục đích, consent, yêu cầu truy cập/sửa/xóa; rà soát luật hiện hành.                   |
| SEC-12 | Backup tự động, mã hóa, restore thử; test dùng dữ liệu giả/ẩn danh; dependency/secret scan, SAST, DAST và đánh giá lỗ hổng.                                                                      |
| SEC-13 | MFA Admin và tài khoản nhạy cảm, tái xác thực khi đổi quyền/xuất dữ liệu, chống lạm dụng export và Excel formula injection.                                                                      |

Trước kinh doanh thật: rà soát quy định bảo vệ dữ liệu cá nhân, nghĩa vụ
lưu trú và hóa đơn/thuế/merchant với người phụ trách pháp lý. Chốt thời
hạn lưu dữ liệu theo mục đích và nghĩa vụ; bản này không khẳng định thời
hạn pháp lý cụ thể. Không xóa lịch sử tài chính để đáp ứng yêu cầu xóa
tài khoản; tách và ẩn danh dữ liệu đủ điều kiện.

# 12. Yêu cầu phi chức năng (NFR)

Các ngưỡng là mục tiêu đề xuất cho quy mô 380 phòng kinh doanh, cần chủ
dự án chốt, đo trên staging với cấu hình và dataset đã ghi nhận.

| **Mã** | **Mục tiêu**                                                                              | **Nghiệm thu**                         |
|--------|-------------------------------------------------------------------------------------------|----------------------------------------|
| NFR-01 | API đọc p95 ≤ 800ms; tạo booking p95 ≤ 2s (không tính provider), 50 người dùng đồng thời. | Load test, p95/lỗi/DB lock             |
| NFR-02 | LCP mục tiêu ≤ 2,5s ở điều kiện thử thích hợp; ảnh tối ưu, lazy load, bundle nhỏ.         | Lighthouse/đo trình duyệt              |
| NFR-03 | Không double-booking, không ghi thu/hoàn lặp; restart không mất đơn.                      | SQL concurrency, replay, restart       |
| NFR-04 | Khả dụng mục tiêu 99,5%/tháng, health check và cảnh báo.                                  | Đo sau phát hành                       |
| NFR-05 | RPO ≤ 24h, RTO ≤ 4h; backup tự động, restore thử.                                         | Restore riêng, đo thời gian, đối chiếu |
| NFR-06 | Responsive; mục tiêu WCAG 2.2 AA luồng chính, Chrome/Edge/Firefox/Safari hỗ trợ.          | Mobile, keyboard, tương phản           |
| NFR-07 | Không còn lỗi nghiêm trọng/cao chưa xử lý trước go-live.                                  | SAST/SCA/DAST, RBAC/CSRF               |
| NFR-08 | Phân lớp, lint, test/build CI, migration version, OpenAPI, log correlation ID.            | Kiểm CI, code review                   |
| NFR-09 | Dịch vụ ngoài lỗi không làm mất đơn; timeout/retry giới hạn.                              | Giả lập lỗi network/provider           |

# 13. Triển khai Azure App Service Linux + Vercel qua HTTPS

## 13.1. Môi trường

| **Môi trường**  | **Nguyên tắc**                                                                                                       |
|-----------------|----------------------------------------------------------------------------------------------------------------------|
| Local           | Frontend/backend local, SQL test riêng, payment/email sandbox, khóa dev.                                             |
| Staging/Preview | Vercel preview, Azure app/staging riêng, DB test hoặc bản ẩn danh, OAuth callback rõ, không thu tiền thật.           |
| Production      | Vercel frontend, Azure API Linux, SQL Server hiện có hoặc Azure SQL, HTTPS; phê duyệt CI/CD, backup trước migration. |

| **Biến mẫu**                                                        | **Nơi khai báo / mục đích**                                                                |
|---------------------------------------------------------------------|--------------------------------------------------------------------------------------------|
| VITE_API_BASE_URL                                                   | Đặt là /api/v1 (cùng domain, Vercel rewrite sang Azure, xem Phụ lục B). Không chứa secret. |
| NODE_ENV, PORT, FRONTEND_ORIGIN                                     | Azure cấu hình runtime, cổng và origin được phép.                                          |
| DB_SERVER, DB_NAME, DB_USER, DB_PASSWORD hoặc managed identity      | Azure secret/Key Vault; quyền tối thiểu và TLS.                                            |
| SESSION_SECRET, OTP_HMAC_KEY                                        | Azure secret tách biệt, rotate có kế hoạch.                                                |
| GOOGLE_CLIENT_ID/SECRET; APPLE_CLIENT_ID/TEAM_ID/KEY_ID/PRIVATE_KEY | Azure cấu hình và secret OAuth; private key chỉ server.                                    |
| EMAIL\_\*; PAYMENT\_\*; WEBHOOK_SECRET                              | Azure; sandbox/production tách.                                                            |
| PUBLIC_API_URL, CALLBACK_BASE_URL                                   | Azure; URL callback HTTPS đúng.                                                            |
| STORAGE\_\*; LOG_LEVEL                                              | Azure; quyền ảnh/log; log redacted.                                                        |

## 13.2. Quy trình triển khai bảo toàn dữ liệu

- Chốt release, chạy lint, unit/integration/E2E, build, dependency và
  secret scan; Node version được Azure hỗ trợ, phù hợp lockfile.

- Kiểm CSDL hiện tại: schema, quyền, network, dung lượng; backup và
  restore thử riêng. Chạy migration trên bản sao trước, không reset/xóa
  CSDL thực.

- Azure App Service Linux: startup command theo package.json, process
  lắng nghe PORT do môi trường cấp; biến môi trường, SQL TLS, HTTPS
  Only, readiness/log/monitor, network hạn chế DB.

- Migration có phê duyệt bằng tài khoản triển khai riêng; runtime chỉ
  quyền cần. Đối chiếu count/FK/booking/payment trước và sau; không chạy
  seed production gây ghi đè.

- Vercel: chọn root frontend, build Vite, output dist, SPA rewrite cho
  route frontend không phải asset; API vẫn gọi Azure URL, không đưa
  secret vào VITE\_.

- Đăng ký callback/domain Google/Apple và webhook provider HTTPS; cấu
  hình CORS/CSRF/cookie. Ưu tiên domain tùy chỉnh cùng site hoặc reverse
  proxy kiểm soát nếu cookie cross-site bị chặn.

- Smoke test readiness, login/OTP/Google/Apple nếu cấu hình,
  availability, giữ phòng, payment sandbox, RBAC, deep link/refresh; xác
  minh backup/cảnh báo. Chỉ thanh toán thật khi phê duyệt.

- Rollback: giữ release trước tương thích schema; rollback app nếu lỗi.
  Migration có ghi mới không tự đảo bừa, đánh giá và forward fix hoặc
  phục hồi phê duyệt/đối soát để tránh mất giao dịch.

Điều kiện Apple: cấu hình Services ID liên kết App ID hỗ trợ Sign in
with Apple, domain và return URL; kiểm tra tài khoản developer và relay
email trước bật. Cổng thanh toán thật và gói Azure/Vercel phải xác minh
hợp đồng, chi phí, quyền sử dụng và cấu hình chính xác.

Tham chiếu Microsoft Learn: [<u>Xem tài liệu chính
thức</u>](https://learn.microsoft.com/en-us/azure/app-service/configure-language-nodejs)

Tham chiếu Apple Developer: [<u>Xem tài liệu chính
thức</u>](https://developer.apple.com/help/account/capabilities/configure-sign-in-with-apple-for-the-web)

## 13.3. Vận hành và xử lý sự cố

- /health/live kiểm tiến trình; /health/ready kiểm phụ thuộc thiết yếu
  với timeout; không lộ credential hoặc schema.

- Cảnh báo 5xx, p95, connection pool/DB locks, hold quá hạn, webhook
  lỗi, tiền chưa đối soát, backlog email, backup lỗi. Log theo
  correlation ID.

- Job expiry/outbox có lease/lock hoặc idempotent khi nhiều instance;
  không dựa vào setTimeout duy nhất trong web process.

- Khi lỗi tiền/phòng: tạm khóa chức năng rủi ro, giữ lịch sử, đối soát
  provider/SQL, thông báo khách và khắc phục. Không xóa dữ liệu để sửa
  lỗi.

# 14. Kiểm thử và tiêu chí nghiệm thu

Kiểm thử unit quy tắc ngày/giá/OTP/hoàn; integration API + SQL thật
trong môi trường test; E2E trình duyệt + sandbox; security, load,
backup/restore và smoke. Ghi kết quả thực, log/ảnh đã che bí mật. Dưới
đây là test case thiết kế, chưa chạy trên mã nguồn.

| **Mã / yêu cầu**   | **Kịch bản**                                                                 | **Kết quả mong đợi**                                          |
|--------------------|------------------------------------------------------------------------------|---------------------------------------------------------------|
| TC-01 / A01        | Đăng ký hợp lệ, field thiếu, trùng username khác hoa thường/email.           | Tạo một tài khoản; từ chối dữ liệu lỗi/trùng.                 |
| TC-02 / A02        | Đặt khi chưa xác minh, OTP xác minh hợp lệ.                                  | Chưa xác minh bị chặn; đúng mã kích hoạt.                     |
| TC-03 / A03        | Sai mật khẩu nhiều lần, username không tồn tại.                              | Thông báo chung, rate limit/chặn tạm.                         |
| TC-04 / A07        | OTP sai/hết hạn/lặp/gửi lại/đúng.                                            | Chỉ mã mới dùng một lần, reset thu hồi phiên.                 |
| TC-05 / A04–06     | Google/Apple, state/token sai, email trùng, relay.                           | Token sai bị chặn, không link ngầm, bổ sung hồ sơ.            |
| TC-06 / R01–03     | Ngày sai/quá khứ, quá sức chứa, phòng bảo trì.                               | Từ chối; tồn kho toàn kỳ đúng.                                |
| TC-07 / BR-02      | Nhập 400 phòng, tìm kiếm công khai.                                          | 380 phòng khách, 20 phòng nhân viên không mở bán.             |
| TC-08 / B02        | Hai khách đặt phòng cuối cùng đồng thời.                                     | Một thành công, một 409; không trùng phòng.                   |
| TC-09 / B02        | Hold hết 15p, job chậm/restart.                                              | Tồn kho giải phóng, EXPIRED; không mất đơn hợp lệ.            |
| TC-10 / BR-03      | Đơn A trả ngày 5, B nhận ngày 5.                                             | Cho phép nếu đủ điều kiện.                                    |
| TC-11 / BR-06–08   | Giá lễ đổi, voucher hết lượt khi xác nhận.                                   | Giá server đúng, lượt cuối chỉ một, yêu cầu xác nhận lại.     |
| TC-12 / P01–03     | Sandbox thành công/thất bại; return giả, chữ ký/amount sai.                  | Chỉ webhook hợp lệ xác nhận.                                  |
| TC-13 / P03        | Webhook lặp và chạy song song.                                               | Một payment/hiệu ứng, không thu lặp.                          |
| TC-14 / P04        | Provider timeout/mất webhook; retry.                                         | Truy vấn/đối soát; không tạo trùng.                           |
| TC-15 / P05        | Tiền tới sau hạn, còn/hết phòng.                                             | Còn tái xác nhận hợp lệ; hết hoàn và báo.                     |
| TC-16 / B05        | Hủy đúng mốc 72h, 24h, dưới 24h, chủ hủy.                                    | Tỷ lệ snapshot đúng, giải phóng và refund riêng.              |
| TC-17 / P06        | Yêu cầu refund lặp/vượt số thu.                                              | Từ chối; hoàn hợp lệ có audit.                                |
| TC-18 / B06/S06    | Đổi ngày/gia hạn trùng; chênh lệch.                                          | Rollback giữ đơn cũ; thành công khi đủ điều kiện.             |
| TC-19 / S04–05     | Check-in phòng bẩn/thiếu điều kiện; checkout dịch vụ.                        | Chặn lỗi; phiếu và tiền đúng, DIRTY.                          |
| TC-20 / S07        | Buồng phòng dọn, báo hỏng, khóa bảo trì.                                     | CLEAN đúng, không cấp phòng bảo trì.                          |
| TC-21 / S08        | Thu tiền, đóng ca, lệch tiền.                                                | Tổng đúng; ghi chênh lệch/audit.                              |
| TC-22 / SEC-04     | Khách A đoán ID B, tự sửa role, vào Admin.                                   | 403/404, không đọc/sửa/nâng quyền.                            |
| TC-23 / SEC-02     | Khóa nhân viên, refresh token cũ.                                            | Phiên thu hồi.                                                |
| TC-24 / SEC-04     | Buồng phòng truy cập tiền/CCCD.                                              | Bị từ chối.                                                   |
| TC-25 / SEC-05–08  | XSS comment, SQLi, CSRF, CORS, upload sai.                                   | Không thực thi/ghi trái phép; lỗi kiểm soát.                  |
| TC-26 / B07        | Review trước checkout, review lặp.                                           | Từ chối; một review hợp lệ.                                   |
| TC-27 / M06        | Báo cáo tiền/hoàn/công suất, export có công thức.                            | Khớp DB, không tính phòng nhân viên, chống formula injection. |
| TC-28 / NFR-01–03  | 50 user đồng thời, restart worker.                                           | Đạt mục tiêu đã chốt, không mất/trùng đơn.                    |
| TC-29 / NFR-05     | Restore backup vào DB riêng, đối chiếu.                                      | Đạt RPO/RTO đã chốt, DB thật nguyên vẹn.                      |
| TC-30 / NFR-06     | Mobile, desktop, keyboard, mất mạng, reload route.                           | Không tràn/mất điều hướng, trạng thái rõ.                     |
| TC-31 / triển khai | HTTPS, DB TLS, callback, Vercel reload, health, secret.                      | Cấu hình đúng, không lộ bí mật.                               |
| TC-32 / B08/NFR-09 | Email lỗi, provider timeout, webhook trễ.                                    | Đơn không mất, outbox retry/cảnh báo; không lặp.              |
| TC-33 / M09        | Phân phòng nhân viên tới giới hạn sức chứa; thử đặt phòng đó từ trang khách. | Phân công nội bộ đúng, không mở bán hoặc tính doanh thu.      |

## 14.1. Điều kiện nghiệm thu

- Tất cả P0 đã triển khai, test qua; các P1 cam kết được hoàn tất hoặc
  hoãn có phê duyệt.

- Không còn lỗi Critical/High chưa xử lý; kiểm tra quyền từng tài
  nguyên, payment và SQL concurrency đạt.

- CSDL cũ nguyên vẹn; backup/restore kiểm chứng, rollback release và
  runbook đầy đủ.

- Frontend chạy Vercel và backend Azure qua HTTPS, OAuth/OTP, thao tác
  thông thường và sandbox kiểm chứng; chỉ bật tiền thật sau phê duyệt
  merchant.

- Bàn giao source, .env.example không secret, migration, API docs, kết
  quả test, quy trình deploy và danh sách giới hạn.

# 15. Lộ trình và bộ hồ sơ thiết kế

| **Giai đoạn** | **Đầu ra**                                                                                       |
|---------------|--------------------------------------------------------------------------------------------------|
| Tuần 1–2      | Chốt yêu cầu, actor/role, mockup, kiến trúc, khảo sát CSDL và migration, môi trường test.        |
| Tuần 3–4      | Đăng ký/OTP, login, Google, hồ sơ, RBAC, bảo mật nền.                                            |
| Tuần 5–6      | Danh mục 400 phòng, lịch, quote, hold/booking, SQL concurrency.                                  |
| Tuần 7–8      | Một cổng sandbox, webhook, hủy/hoàn, email/outbox.                                               |
| Tuần 9–10     | Lễ tân, check-in/out, Admin phòng/giá, đối soát; Apple và cổng bổ sung theo nguồn lực.           |
| Tuần 11–12    | Báo cáo, tích hợp, bảo mật/load/restore test, migration/CI/CD, staging; go-live khi đủ tiêu chí. |

Bộ tài liệu cần thực hiện khi phân tích và thiết kế: Use Case tổng
thể/phân rã; Activity cho đăng ký, đặt, thanh toán, hủy, nhận/trả; State
Machine booking/payment/refund/phòng; Sequence giữ chỗ
SQL/webhook/OAuth; Class Diagram; ERD vật lý và từ điển dữ liệu;
Component/Deployment Diagram frontend–API–SQL; sitemap/wireframe;
OpenAPI; ma trận truy vết FR–TC, kế hoạch migration/runbook. Đây là danh
mục đầu ra tiếp theo, không khẳng định đã vẽ trong tài liệu.

# 16. Các quyết định cần phê duyệt

| **Mục**            | **Đề xuất / cần chốt**                                                                                                          |
|--------------------|---------------------------------------------------------------------------------------------------------------------------------|
| Kiến trúc          | React/Vite – Node/Express Azure Linux – SQL Server – Vercel; xác nhận framework/schema thật. Không chuyển/xóa DB khi không cần. |
| Phòng              | 400 tổng, 380 khách và 20 nhân viên; phân bổ 110/50/150/70 mang tính đề xuất; xác nhận phòng gia đình/trẻ em/khách quốc tế.     |
| Lưu trú            | 14h/12h, người đứng tên đủ 18; chốt nhận sớm/trả muộn, no-show, đặt cọc, giấy tờ.                                               |
| Tài chính          | 72h/24h; 100/50/0% mẫu; chốt thuế/phí, quy tắc hoàn, công nợ và thời gian hoàn.                                                 |
| Xác thực           | OTP email, Google P0, Apple P1 phụ thuộc developer; chốt MFA/relay.                                                             |
| Cổng tiền          | QR/chuyển khoản, MoMo, VNPAY đều cần hỗ trợ mục tiêu; chọn sandbox đầu tiên và kiểm merchant.                                   |
| Vận hành           | Quyền nhân viên, duyệt hoàn, thời hạn lưu dữ liệu, điều khoản/pháp lý, xử lý sự cố.                                             |
| Chất lượng/chi phí | Chốt tải, RPO/RTO/KPI, budget Azure/Vercel/SQL/email và lịch phát hành.                                                         |

# 17. Nguồn và ghi chú

Nguồn gốc: Dac_ta_web_dat_phong_khach_san.docx, bản 1.0 ngày 30/12/2026,
7 trang. Bản 2.0 bảo toàn nghiệp vụ chính, mở rộng yêu cầu theo VNHotel
(quy mô, công nghệ, triển khai) và bổ sung tiêu chí. Giá, chính sách,
phân bổ phòng, OTP, KPI và lộ trình là đề xuất cần phê duyệt. Tài liệu
kỹ thuật tham chiếu Microsoft Learn và Apple Developer tại các mục liên
quan. Khi triển khai, kiểm tra lại phiên bản và môi trường chính xác.

# Phụ lục A. Quyết định đã chốt cho phiên bản code đầu tiên

Đây là giá trị mặc định để AI không phải đoán. Chủ dự án có thể đổi
trước khi bắt đầu; các mục về tiền, chính sách và pháp lý cần duyệt lại
trước khi kinh doanh thật.

| **Mục**              | **Đã chốt**                                                                                                                                                                  |
|----------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Khách sạn mẫu        | VNHotel, Đà Lạt; 400 phòng (380 bán, 20 nhân viên).                                                                                                                          |
| Đơn đặt              | Một phòng mỗi đơn (vẫn dùng bảng booking_items để mở rộng). Tối đa 30 đêm, đặt trước tối đa 365 ngày.                                                                        |
| Thanh toán của khách | Đặt trên web phải trả online 100%. Trả tại quầy chỉ áp dụng cho đơn do lễ tân tạo: xác nhận ngay, ghi công nợ, thu đủ trước khi check-out.                                   |
| Cổng thanh toán      | Mock QR, MoMo, VNPAY bắt buộc; VNPAY sandbox tùy chọn. Cấm tiền thật, xem K. |
| Giá                  | VNĐ, số nguyên; thuế/phí = 0 (giá đã gồm). Cuối tuần là đêm Thứ Sáu và Thứ Bảy (+20%); ngày lễ +30%; ưu tiên lễ \> cuối tuần \> cơ bản.                                      |
| Giữ phòng            | 15 phút cho đơn chờ thanh toán online.                                                                                                                                       |
| Hủy                  | Từ 72 giờ: 100%; 24 đến dưới 72 giờ: 50%; dưới 24 giờ: 0%; khách sạn hủy: 100%. Mốc là 14:00 ngày nhận theo giờ Việt Nam; làm tròn xuống đồng.                               |
| No-show              | Job đánh dấu lúc 06:00 ngày sau ngày nhận nếu đơn chưa check-in.                                                                                                             |
| Hoàn tiền            | Luôn chờ Admin duyệt. Mock hoàn tự động sau khi duyệt; VNPAY hoàn thủ công ngoài hệ thống rồi Admin nhập mã tham chiếu (tích hợp API hoàn làm sau).                          |
| Đổi ngày (P1)        | Trả thêm chênh lệch trước khi đổi; chênh lệch giảm thì tạo yêu cầu hoàn.                                                                                                     |
| Đăng nhập            | Username/password; Google adapter bắt buộc, live khi có khóa; Apple tùy chọn, xem K. |
| Phiên                | Session token ngẫu nhiên trong cookie HttpOnly, SameSite=Lax; DB chỉ lưu hash; hết hạn 7 ngày, không hoạt động 24 giờ thì hết. Không dùng JWT trong localStorage.            |
| MFA Admin            | P1, bắt buộc trước khi vận hành thật (OTP email).                                                                                                                            |

# Phụ lục B. Công nghệ, cấu trúc và cấu hình

| **Thành phần** | **Chốt dùng**                                                                                                          |
|----------------|------------------------------------------------------------------------------------------------------------------------|
| Runtime, repo  | Node.js 24 LTS, JavaScript (ES modules), npm workspaces: apps/web và apps/api.                                         |
| Frontend       | React, Vite, React Router, Tailwind CSS, TanStack Query, React Hook Form, Zod, react-day-picker, Recharts.             |
| Backend        | Express, Zod, gói mssql (SQL tham số hóa, không ORM), argon2, helmet, express-rate-limit, pino, nodemailer, node-cron. |
| CSDL           | SQL Server 2022 (Docker cho máy cá nhân); migration là file .sql đánh số, có script chạy và bảng schema_migrations.    |
| Kiểm thử       | Vitest, Supertest (SQL Server thật), Playwright. ESLint, Prettier.                                                     |
| Tài liệu API   | OpenAPI 3 tại apps/api/openapi.yaml, cập nhật cùng code.                                                               |
| Ảnh            | Interface Storage: local (thư mục uploads) khi phát triển; Azure Blob khi triển khai.                                  |

Cấu trúc thư mục (thay mục 7.1):

```
vnhotel/
  AGENTS.md  README.md  docker-compose.yml  .env.example
  docs/SPEC.md  docs/PROGRESS.md
  apps/web/src/{pages,components,features,lib}
  apps/web/vercel.json
  apps/api/src/{routes,services,repositories,middleware,jobs,providers,utils}
  apps/api/{migrations,seeds,tests,openapi.yaml}
  e2e/
```

Lệnh chuẩn ở thư mục gốc: npm run dev, db:migrate, db:seed, lint, test,
test:e2e, build.

File .env.example:

```
NODE_ENV=development
APP_MODE=local
DEMO_PAYMENTS_ENABLED=true
DEMO_DATA_ONLY=true
MOCK_WEBHOOK_SECRET=
PORT=4000
FRONTEND_ORIGIN=http://localhost:5173
DB_SERVER=localhost
DB_PORT=1433
DB_NAME=vnhotel
DB_USER=sa
DB_PASSWORD=
DB_ENCRYPT=true
DB_TRUST_CERT=true        # chi dung o may ca nhan
SESSION_SECRET=
OTP_HMAC_KEY=
EMAIL_PROVIDER=console    # console | smtp
SMTP_HOST=
SMTP_PORT=
SMTP_USER=
SMTP_PASSWORD=
PAYMENT_PROVIDERS=mock    # mock,vnpay
VNPAY_TMN_CODE=
VNPAY_HASH_SECRET=
VNPAY_PAY_URL=https://sandbox.vnpayment.vn/paymentv2/vpcpay.html
VNPAY_RETURN_URL=http://localhost:5173/payment/result
GOOGLE_ENABLED=false
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_REDIRECT_URI=http://localhost:5173/api/v1/auth/google/callback
APPLE_ENABLED=false
APPLE_CLIENT_ID=
APPLE_TEAM_ID=
APPLE_KEY_ID=
APPLE_PRIVATE_KEY=
APPLE_REDIRECT_URI=
STORAGE_PROVIDER=local
SEED_ADMIN_EMAIL=admin@vnhotel.test
SEED_ADMIN_PASSWORD=
```

## B.1. Chế độ giả lập

- EMAIL_PROVIDER=console: in email và OTP ra log, chỉ khi NODE_ENV khác
  production và APP_MODE=local.

- Payment mock: các kênh QR, MoMo, VNPAY mô phỏng theo K. Cho phép NODE_ENV=production khi APP_MODE=demo, DEMO_PAYMENTS_ENABLED=true, không thu tiền thật. Bản đồ án cấm APP_MODE=real; xem K.2.

- Thiếu khóa Google/Apple thì ẩn nút hoặc ghi “Chưa cấu hình”, trả 404 cho route tương ứng; Google thật là nghiệm thu có điều kiện, Apple tùy chọn (K.4–K.5).

## B.2. Cookie và domain khi triển khai

- Vercel rewrite /api/:path\* sang
  https://\<api\>.azurewebsites.net/api/:path\*, nhờ đó web và API cùng
  origin, cookie không bị chặn. Rewrite SPA đặt sau rewrite API.

- Đường dẫn callback Google/Apple dùng domain frontend. IPN của cổng
  thanh toán gọi thẳng URL Azure.

- Cấu hình trust proxy đúng số lớp proxy để rate limit lấy đúng IP.

- CSRF: GET /api/v1/auth/csrf trả token; mọi request POST/PATCH/DELETE
  gửi header X-CSRF-Token, trừ IPN/webhook.

# Phụ lục C. Schema SQL Server khởi đầu (migration 001)

Chuyển thành file migration. Đoạn SQL này chưa được chạy thử; AI phải
chạy trên SQL Server và sửa lỗi nếu có. Phần bảng cho chức năng P1 nằm ở
migration sau, theo mục 8.

```
CREATE TABLE users(id INT IDENTITY PRIMARY KEY, username NVARCHAR(30) NULL,
 email NVARCHAR(254) NOT NULL, password_hash NVARCHAR(255) NULL, full_name NVARCHAR(100) NOT NULL,
 phone VARCHAR(20) NULL, birth_date DATE NULL, email_verified_at DATETIME2 NULL,
 status VARCHAR(10) NOT NULL DEFAULT 'ACTIVE' CHECK(status IN('ACTIVE','LOCKED')),
 created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME());
CREATE UNIQUE INDEX ux_users_email ON users(email);
CREATE UNIQUE INDEX ux_users_username ON users(username) WHERE username IS NOT NULL;
CREATE TABLE user_roles(user_id INT NOT NULL REFERENCES users(id),
 role VARCHAR(20) NOT NULL CHECK(role IN('CUSTOMER','RECEPTIONIST','HOUSEKEEPING','ADMIN')),
 PRIMARY KEY(user_id,role));
CREATE TABLE oauth_identities(id INT IDENTITY PRIMARY KEY, user_id INT NOT NULL REFERENCES users(id),
 provider VARCHAR(10) NOT NULL, provider_subject NVARCHAR(255) NOT NULL,
 UNIQUE(provider,provider_subject));
CREATE TABLE sessions(id INT IDENTITY PRIMARY KEY, user_id INT NOT NULL REFERENCES users(id),
 token_hash CHAR(64) NOT NULL UNIQUE, expires_at DATETIME2 NOT NULL,
 last_seen_at DATETIME2 NOT NULL, revoked_at DATETIME2 NULL);
CREATE TABLE auth_challenges(id INT IDENTITY PRIMARY KEY, user_id INT NOT NULL REFERENCES users(id),
 purpose VARCHAR(20) NOT NULL, otp_hmac CHAR(64) NOT NULL, expires_at DATETIME2 NOT NULL,
 attempts INT NOT NULL DEFAULT 0, used_at DATETIME2 NULL,
 created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME());
CREATE TABLE consents(id INT IDENTITY PRIMARY KEY, user_id INT NOT NULL REFERENCES users(id),
 consent_type VARCHAR(30) NOT NULL, policy_version VARCHAR(20) NOT NULL,
 accepted_at DATETIME2 NOT NULL, withdrawn_at DATETIME2 NULL);
CREATE TABLE room_types(id INT IDENTITY PRIMARY KEY, code VARCHAR(20) NOT NULL UNIQUE,
 name NVARCHAR(100) NOT NULL, capacity INT NOT NULL CHECK(capacity>0),
 base_price DECIMAL(19,0) NOT NULL CHECK(base_price>=0), description NVARCHAR(2000) NULL,
 amenities NVARCHAR(2000) NULL CHECK(amenities IS NULL OR ISJSON(amenities)=1),
 is_sellable BIT NOT NULL, is_active BIT NOT NULL DEFAULT 1);
CREATE TABLE room_images(id INT IDENTITY PRIMARY KEY, room_type_id INT NOT NULL REFERENCES room_types(id),
 url NVARCHAR(500) NOT NULL, alt NVARCHAR(200) NOT NULL, sort_order INT NOT NULL DEFAULT 0);
CREATE TABLE rooms(id INT IDENTITY PRIMARY KEY, room_type_id INT NOT NULL REFERENCES room_types(id),
 room_number VARCHAR(10) NOT NULL UNIQUE, floor INT NOT NULL,
 operational_status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
 housekeeping_status VARCHAR(10) NOT NULL DEFAULT 'CLEAN'
  CHECK(housekeeping_status IN('CLEAN','DIRTY','CLEANING','INSPECTED')), row_ver ROWVERSION);
CREATE TABLE room_blocks(id INT IDENTITY PRIMARY KEY, room_id INT NOT NULL REFERENCES rooms(id),
 start_date DATE NOT NULL, end_date DATE NOT NULL, reason NVARCHAR(300) NOT NULL,
 status VARCHAR(10) NOT NULL DEFAULT 'ACTIVE', created_by INT NOT NULL REFERENCES users(id),
 CHECK(end_date>start_date));
CREATE TABLE price_rules(id INT IDENTITY PRIMARY KEY, room_type_id INT NOT NULL REFERENCES room_types(id),
 start_date DATE NOT NULL, end_date DATE NOT NULL, kind VARCHAR(10) NOT NULL CHECK(kind IN('HOLIDAY','WEEKEND')),
 price DECIMAL(19,0) NOT NULL CHECK(price>=0), is_active BIT NOT NULL DEFAULT 1, CHECK(end_date>=start_date));
CREATE TABLE bookings(id INT IDENTITY PRIMARY KEY, code VARCHAR(16) NOT NULL UNIQUE,
 user_id INT NULL REFERENCES users(id), guest_name NVARCHAR(100) NOT NULL, guest_phone VARCHAR(20) NOT NULL,
 guest_email NVARCHAR(254) NULL, note NVARCHAR(500) NULL,
 source VARCHAR(10) NOT NULL CHECK(source IN('WEB','STAFF')), check_in DATE NOT NULL, check_out DATE NOT NULL,
 guest_count INT NOT NULL CHECK(guest_count>0),
 status VARCHAR(20) NOT NULL CHECK(status IN('PENDING_PAYMENT','CONFIRMED','CHECKED_IN',
  'COMPLETED','CANCELLED','EXPIRED','NO_SHOW')),
 expires_at DATETIME2 NULL, subtotal DECIMAL(19,0) NOT NULL, discount DECIMAL(19,0) NOT NULL DEFAULT 0,
 total DECIMAL(19,0) NOT NULL CHECK(total>=0), policy_snapshot NVARCHAR(MAX) NOT NULL,
 idempotency_key VARCHAR(64) NOT NULL, created_by INT NOT NULL REFERENCES users(id),
 created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(), row_ver ROWVERSION,
 CHECK(check_out>check_in), UNIQUE(created_by,idempotency_key));
CREATE INDEX ix_bookings_expiry ON bookings(status,expires_at);
CREATE INDEX ix_bookings_user ON bookings(user_id,created_at);
CREATE TABLE booking_items(id INT IDENTITY PRIMARY KEY, booking_id INT NOT NULL REFERENCES bookings(id),
 room_id INT NOT NULL REFERENCES rooms(id), room_type_id INT NOT NULL REFERENCES room_types(id));
CREATE TABLE booking_nightly_rates(booking_item_id INT NOT NULL REFERENCES booking_items(id),
 stay_date DATE NOT NULL, unit_price DECIMAL(19,0) NOT NULL, PRIMARY KEY(booking_item_id,stay_date));
-- Khoa chong trung: moi phong chi co 1 don moi dem
CREATE TABLE room_nights(room_id INT NOT NULL REFERENCES rooms(id), stay_date DATE NOT NULL,
 booking_item_id INT NOT NULL REFERENCES booking_items(id), PRIMARY KEY(room_id,stay_date));
CREATE TABLE booking_status_history(id INT IDENTITY PRIMARY KEY, booking_id INT NOT NULL REFERENCES bookings(id),
 from_status VARCHAR(20) NULL, to_status VARCHAR(20) NOT NULL, actor_id INT NULL REFERENCES users(id),
 reason NVARCHAR(300) NULL, changed_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME());
CREATE TABLE payments(id INT IDENTITY PRIMARY KEY, booking_id INT NOT NULL REFERENCES bookings(id),
 provider VARCHAR(10) NOT NULL, amount DECIMAL(19,0) NOT NULL CHECK(amount>0),
 provider_ref VARCHAR(64) NOT NULL, idempotency_key VARCHAR(64) NOT NULL,
 status VARCHAR(10) NOT NULL CHECK(status IN('CREATED','PENDING','SUCCEEDED','FAILED','EXPIRED')),
 paid_at DATETIME2 NULL, created_by INT NULL REFERENCES users(id),
 created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
 UNIQUE(provider,provider_ref), UNIQUE(booking_id,idempotency_key));
CREATE TABLE payment_events(id INT IDENTITY PRIMARY KEY, provider VARCHAR(10) NOT NULL,
 event_key VARCHAR(128) NOT NULL, payment_id INT NULL REFERENCES payments(id),
 payload NVARCHAR(MAX) NOT NULL, received_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
 processing_status VARCHAR(20) NOT NULL, UNIQUE(provider,event_key));
CREATE TABLE refunds(id INT IDENTITY PRIMARY KEY, payment_id INT NOT NULL REFERENCES payments(id),
 amount DECIMAL(19,0) NOT NULL CHECK(amount>0), reason NVARCHAR(300) NOT NULL,
 status VARCHAR(12) NOT NULL CHECK(status IN('REQUESTED','APPROVED','REJECTED','PROCESSING','SUCCEEDED','FAILED')),
 requested_by INT NULL REFERENCES users(id), approved_by INT NULL REFERENCES users(id),
 provider_ref VARCHAR(64) NULL, idempotency_key VARCHAR(64) NOT NULL UNIQUE, refunded_at DATETIME2 NULL);
CREATE TABLE services(id INT IDENTITY PRIMARY KEY, name NVARCHAR(100) NOT NULL,
 price DECIMAL(19,0) NOT NULL CHECK(price>=0), is_active BIT NOT NULL DEFAULT 1);
CREATE TABLE booking_services(id INT IDENTITY PRIMARY KEY, booking_id INT NOT NULL REFERENCES bookings(id),
 service_id INT NOT NULL REFERENCES services(id), quantity INT NOT NULL CHECK(quantity>0),
 unit_price DECIMAL(19,0) NOT NULL, created_by INT NOT NULL REFERENCES users(id));
CREATE TABLE notifications_outbox(id INT IDENTITY PRIMARY KEY, template VARCHAR(40) NOT NULL,
 recipient NVARCHAR(254) NOT NULL, payload NVARCHAR(MAX) NOT NULL, dedup_key VARCHAR(128) NOT NULL UNIQUE,
 status VARCHAR(10) NOT NULL DEFAULT 'PENDING', attempts INT NOT NULL DEFAULT 0, next_retry_at DATETIME2 NULL);
CREATE TABLE hotel_settings(setting_key VARCHAR(60) PRIMARY KEY, value NVARCHAR(MAX) NOT NULL,
 version INT NOT NULL DEFAULT 1, updated_by INT NULL REFERENCES users(id));
CREATE TABLE audit_logs(id BIGINT IDENTITY PRIMARY KEY, actor_id INT NULL, action VARCHAR(60) NOT NULL,
 target_type VARCHAR(40) NULL, target_id VARCHAR(40) NULL, result VARCHAR(10) NOT NULL,
 correlation_id VARCHAR(40) NOT NULL, metadata NVARCHAR(MAX) NULL,
 created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME());
```

# Phụ lục D. Thuật toán nghiệp vụ

## D.1. Tính giá

```
nights = cac ngay d thoa check_in <= d < check_out
price(d) = rule HOLIDAY dang bat chua d
           ?? (d la Thu Sau/Thu Bay ? rule WEEKEND chua d : null)
           ?? room_type.base_price
subtotal = sum(price(d));  total = subtotal - discount (>= 0)
```

## D.2. Tồn kho và giữ phòng

```
BEGIN TRAN
  sp_getapplock 'roomtype:{id}', Exclusive, Transaction, timeout 5000 (ket qua < 0 -> rollback, 409)
  Neu (user, idempotency_key) da co -> tra lai don cu
  Het han cac don PENDING_PAYMENT qua han cua loai phong -> EXPIRED, xoa room_nights
  Tinh lai gia; khac expectedTotal -> rollback, 409 PRICE_CHANGED
  Chon 1 phong: dung loai, ACTIVE, is_sellable,
     khong co room_nights trong [check_in, check_out),
     khong co room_blocks ACTIVE trung (start < check_out AND end > check_in)
  Khong co -> rollback, 409 NO_AVAILABILITY
  Insert bookings, booking_items, nightly_rates, room_nights, history
COMMIT   -- sau do moi goi cong thanh toan / gui email
```

- Phân phòng, tạo bảo trì, đổi phòng và gia hạn đều dùng cùng khóa này.

- Đơn CANCELLED, EXPIRED, NO_SHOW hoặc trả sớm phải xóa room_nights của
  các đêm chưa dùng.

- GET availability bỏ qua hold đã quá hạn kể cả khi job chưa chạy.

## D.3. Chuyển trạng thái

| **Từ**          | **Sang**            | **Điều kiện / người thực hiện**                                            |
|-----------------|---------------------|----------------------------------------------------------------------------|
| PENDING_PAYMENT | CONFIRMED           | IPN hợp lệ, đủ tiền                                                        |
| PENDING_PAYMENT | EXPIRED / CANCELLED | Job quá hạn / chủ đơn hoặc nhân viên                                       |
| EXPIRED         | CONFIRMED           | Chỉ do tiền tới muộn và còn phòng; hết phòng thì giữ EXPIRED và tạo refund |
| CONFIRMED       | CHECKED_IN          | Lễ tân; đúng ngày, phòng CLEAN/INSPECTED                                   |
| CONFIRMED       | CANCELLED / NO_SHOW | Theo chính sách / job no-show                                              |
| CHECKED_IN      | COMPLETED           | Lễ tân; công nợ bằng 0; phòng chuyển DIRTY                                 |

Đơn do lễ tân tạo vào thẳng CONFIRMED. Mọi chuyển trạng thái khác trả
409 INVALID_STATE và được ghi lịch sử. Đơn CANCELLED mà tiền tới sau thì
tạo refund 100%, không khôi phục đơn.

## D.4. Job nền

| **Job**        | **Chu kỳ**      | **Việc làm**                                        |
|----------------|-----------------|-----------------------------------------------------|
| expire-holds   | 1 phút          | Hết hạn đơn, giải phóng phòng                       |
| outbox         | 30 giây         | Gửi email; thử lại tối đa 5 lần, giãn cách tăng dần |
| no-show        | 06:00 hằng ngày | Đánh dấu NO_SHOW                                    |
| reconcile (P1) | 15 phút         | Truy vấn giao dịch PENDING quá 15 phút              |

Mỗi job phải chạy lặp an toàn (idempotent) và dùng applock để hai
instance không xử lý trùng.

# Phụ lục E. Hợp đồng API bổ sung

Tiền tố /api/v1. Lỗi luôn có dạng
{"error":{"code","message","fields","requestId"}}. Danh sách trả
{"items","page","pageSize","total"}.

```
POST /auth/register
 {username,password,confirmPassword,fullName,email,phone,birthDate,acceptPolicy:true}
 -> 201 {userId, verificationRequired:true}
POST /auth/verify-email {email,otp} -> 204
POST /auth/login {username,password} -> 200 {user:{id,username,fullName,roles}} + cookie sid
GET  /me -> 200 {user}
POST /auth/forgot {identifier} -> 202 (luon giong nhau)
POST /auth/verify-otp {identifier,otp} -> 200 {resetToken}
POST /auth/reset {resetToken,newPassword} -> 204
 
GET /availability?checkIn=2027-03-10&checkOut=2027-03-12&guests=2
 -> {items:[{roomTypeId,name,capacity,availableCount,
      nightly:[{date,price}],total}]}
GET /rooms/:id/calendar?month=2027-03 -> {days:[{date,availableCount,price}]}
 
POST /bookings   (header Idempotency-Key)
 {roomTypeId,checkIn,checkOut,guests,guestName,guestPhone,guestEmail,
  note,voucherCode,expectedTotal,policyVersion}
 -> 201 {id,code,status,total,expiresAt}
POST /bookings/:id/payments {provider:"mock"|"vnpay"} -> 201 {paymentId,payUrl}
GET  /payments/:id -> {status,bookingStatus}
POST /bookings/:id/cancel-preview -> {percent,refundAmount,deadline}
POST /bookings/:id/cancel {reason} -> {status,refundId}
POST /bookings/:id/checkin {guests:[{name,idNumber}]}
POST /bookings/:id/checkout {} -> {charges,paid,balance}
POST /bookings/:id/cash-payments {amount,method}
POST /refunds/:id/approve | /reject {reason,providerRef}
```

| **HTTP**  | **code**                                                                      |
|-----------|-------------------------------------------------------------------------------|
| 400       | VALIDATION_ERROR, OTP_INVALID                                                 |
| 401 / 403 | UNAUTHENTICATED / FORBIDDEN, EMAIL_NOT_VERIFIED                               |
| 404       | NOT_FOUND (gồm đơn của người khác)                                            |
| 409       | NO_AVAILABILITY, PRICE_CHANGED, INVALID_STATE, DUPLICATE, VOUCHER_UNAVAILABLE |
| 422 / 429 | BUSINESS_RULE, BALANCE_DUE, ROOM_NOT_READY / RATE_LIMITED                     |

Rate limit mặc định: đăng nhập sai 5 lần/15 phút thì tạm chặn 15 phút;
OTP theo mục 4.2; API khác 100 request/phút/IP. Các route còn lại ở mục
9 viết theo cùng quy ước và mô tả đầy đủ trong openapi.yaml.

# Phụ lục F. Tích hợp VNPAY sandbox

- Cần đăng ký tài khoản sandbox để có TmnCode và HashSecret.

- Tạo URL: tham số vnp_Version=2.1.0, vnp_Command=pay, vnp_TmnCode,
  vnp_Amount (số tiền x 100), vnp_CurrCode=VND, vnp_TxnRef (=
  provider_ref, duy nhất), vnp_OrderInfo, vnp_OrderType, vnp_Locale=vn,
  vnp_ReturnUrl, vnp_IpAddr, vnp_CreateDate, vnp_ExpireDate
  (yyyyMMddHHmmss, GMT+7, không muộn hơn hạn giữ phòng).

- Chữ ký vnp_SecureHash: HMAC-SHA512 trên chuỗi tham số sắp xếp theo
  tên; AI phải đối chiếu cách mã hóa URL với mã mẫu chính thức và có
  unit test.

- IPN là request GET từ máy chủ VNPAY. Chỉ thành công khi
  vnp_ResponseCode=00 và vnp_TransactionStatus=00.

- Trả JSON {RspCode, Message}: 00 đã ghi nhận; 01 không thấy đơn; 02 đã
  xử lý; 04 sai số tiền; 97 sai chữ ký; 99 lỗi khác.

- Return URL chỉ để hiển thị; frontend hỏi lại GET /payments/:id. Máy cá
  nhân không nhận được IPN nếu không có URL công khai (dùng mock hoặc
  tunnel).

- Tài liệu chính thức:
  https://sandbox.vnpayment.vn/apis/docs/thanh-toan-pay/pay.html

# Phụ lục G. Dữ liệu mẫu và giao diện

| **Mã loại**                          | **Phòng**                                   | **Số lượng** |
|--------------------------------------|---------------------------------------------|--------------|
| STAFF (không bán, sức chứa 2, giá 0) | 101–120                                     | 20           |
| SGL_STD – Đơn thường, 400.000đ       | 121–140, 201–240, 301–340, 401–410          | 110          |
| SGL_DLX – Đơn cao cấp, 600.000đ      | 411–440, 501–520                            | 50           |
| DBL_STD – Đôi thường, 800.000đ       | 521–540, 601–640, 701–740, 801–840, 901–910 | 150          |
| DBL_DLX – Đôi cao cấp, 1.200.000đ    | 911–940, 1001–1040                          | 70           |

- Seed phải chạy lặp được mà không tạo trùng; không seed tài khoản demo
  trên production.

- Tài khoản: 1 admin, 1 lễ tân, 1 buồng phòng, 2 khách; mật khẩu lấy từ
  biến môi trường.

- Dịch vụ: ăn sáng 100.000đ, giặt ủi 50.000đ, đưa đón 250.000đ. Voucher
  (P1): WELCOME10 giảm 10%, tối đa 200.000đ.

- Ngày lễ mẫu: 01/01, 30/04, 01/05, 02/09; Admin tự thêm Tết Âm lịch và
  Giỗ Tổ.

- Ảnh: dùng ảnh placeholder tự tạo (SVG), không lấy ảnh có bản quyền từ
  Internet.

- Giao diện: tông xanh rừng và kem gợi không khí Đà Lạt, mobile-first,
  thanh tìm phòng ở trang chủ, thẻ phòng, đồng hồ đếm ngược ở bước thanh
  toán; khu nhân viên/Admin dùng sidebar và bảng có lọc, phân trang.

- Email: xác minh, quên mật khẩu, xác nhận đơn, thanh toán, hủy, hoàn
  tiền.

# Phụ lục H. Pháp lý và chi phí trước khi vận hành thật

- Tuân thủ Luật Bảo vệ dữ liệu cá nhân số 91/2025/QH15 và Nghị định
  356/2025/NĐ-CP (hiệu lực 01/01/2026). Mức xử phạt được quy định tại
  Nghị định 330/2026/NĐ-CP (hiệu lực 19/08/2026). Cần người am hiểu pháp
  lý rà soát.

- Thu tiền thật cần tài khoản merchant, thường yêu cầu đăng ký kinh
  doanh; phí hỏi trực tiếp nhà cung cấp.

- Gói Vercel Hobby chỉ dành cho mục đích cá nhân, phi thương mại; kinh
  doanh thật cần gói trả phí. Kiểm tra giá Azure, SQL, email, Apple
  Developer tại thời điểm triển khai.

# Phụ lục I. Kế hoạch giao việc cho Codex

| **GĐ** | **Nội dung**                                                         | **Xong khi**                                             |
|--------|----------------------------------------------------------------------|----------------------------------------------------------|
| 1      | Khung repo, AGENTS.md, Docker SQL, migration, seed, health           | db:migrate và db:seed chạy 2 lần không lỗi; đủ 400 phòng |
| 2      | Đăng ký, OTP, đăng nhập, phiên, RBAC, CSRF, Google adapter/fixture | TC-01–05 (Apple tùy chọn), 22, 23, K08, K10 |
| 3      | Phòng, lịch, giá, availability, giữ phòng                            | TC-06 đến 11 (voucher để GĐ 7); test 2 request song song |
| 4      | Mock QR/MoMo/VNPAY, IPN test, hủy, hoàn, outbox; VNPAY sandbox tùy chọn | TC-12–17, 32, K02–06 |
| 5      | Lễ tân, check-in/out, buồng phòng                                    | TC-19, 20, 24                                            |
| 6      | Admin: phòng, giá, nhân viên, đối soát, cấu hình, audit              | Các FR P0 của Admin                                      |
| 7      | P1: voucher, đổi ngày, đánh giá, ca, báo cáo, phòng nhân viên; Apple tùy chọn | TC-18, 21, 26, 27, 33, K09 |
| 8      | E2E, bảo mật, tải, CI, hướng dẫn demo Azure + Vercel | TC-25, 28–31, K01, K07, K11; README chạy từ máy sạch |

Lời nhắc mở đầu (dán cho Codex):

```
Đọc toàn bộ docs/SPEC.md, đặc biệt mục 0 và Phụ lục K (ưu tiên cao nhất) cùng Phụ lục A-J.
Tạo AGENTS.md (quy tắc ở Phụ lục J) và docs/PROGRESS.md.
Chỉ làm Giai đoạn 1 của Phụ lục I. Trước khi code, nêu kế hoạch ngắn
và những điểm trong tài liệu còn mâu thuẫn hoặc thiếu.
Sau khi code, tự chạy migrate, seed, lint, test, build và báo kết quả thật.
```

Lời nhắc cho các giai đoạn sau:

```
Đọc AGENTS.md và docs/PROGRESS.md. Làm Giai đoạn N theo docs/SPEC.md.
Viết test cho các TC của giai đoạn, không làm hỏng test cũ,
cập nhật openapi.yaml và PROGRESS.md.
```

# Phụ lục J. Nội dung AGENTS.md

- Nguồn yêu cầu: docs/SPEC.md v3.1; mâu thuẫn thì theo thứ tự Phụ lục K > mục 0 > A–J > mục 1–17.

- Route chỉ nhận/trả dữ liệu; nghiệp vụ ở services; SQL ở repositories,
  luôn tham số hóa.

- Mọi endpoint có kiểm tra quyền và quyền sở hữu; mọi input qua Zod.

- Tiền là số nguyên VNĐ tính ở server; thời điểm lưu UTC, ngày lưu trú
  kiểu DATE giờ Việt Nam.

- Không commit secret; không sửa migration đã chạy; không xóa dữ liệu để
  làm test qua.

- Định nghĩa hoàn thành: lint, test, build đạt; README và PROGRESS được cập nhật; phân biệt PASS/FAIL/SKIPPED_MISSING_CREDENTIALS. Không dùng thanh toán thật, không giả OAuth của nhà cung cấp.

# Phụ lục K. Phạm vi đồ án lập trình web — quyết định ưu tiên phiên bản 3.1

**Áp dụng bắt buộc cho bản đồ án này.** VNHotel là hệ thống mô phỏng quản lý và đặt phòng khách sạn phục vụ học tập, không kinh doanh, không nhận tiền thật. Tất cả chức năng cốt lõi phải có thể chạy local bằng SQL Server, không phụ thuộc vào tài khoản/khóa dịch vụ bên ngoài. Không biến nút giả lập thành chức năng thanh toán hoặc đăng nhập nhà cung cấp thật. Các ràng buộc bảo mật, toàn vẹn dữ liệu, phân quyền và kiểm thử trong các mục trước vẫn có hiệu lực.

## K.1. Phạm vi bắt buộc và tùy chọn

| Hạng mục | Trạng thái nghiệm thu đồ án |
|---|---|
| Username/mật khẩu, đăng ký, xác minh email OTP, đặt lại mật khẩu | Bắt buộc; local dùng email console; thư thật là tùy cấu hình. |
| Google OAuth/OIDC | Bắt buộc có code tích hợp và kiểm thử với provider fixture; nghiệm thu đăng nhập Google thật khi chủ dự án cung cấp Client ID/Secret và callback hợp lệ. Không có cấu hình vẫn chạy mọi luồng cốt lõi. |
| Apple | Tùy chọn; nút thông báo “Chưa cấu hình” hoặc ẩn theo cấu hình; không làm giả màn hình Apple/Apple ID. Chỉ bật khi có thông tin Apple chính thức và domain/callback hợp lệ. |
| Thanh toán | Bắt buộc mô phỏng các kênh QR/chuyển khoản, MoMo, VNPAY; backend, SQL, hủy, hoàn, IPN nội bộ và kiểm thử thật. Không chuyển tiền. |
| VNPAY sandbox | Tùy chọn nâng cao, khi có TmnCode, HashSecret, IPN HTTPS. Chỉ sử dụng sandbox; không chặn nghiệm thu chế độ mock. |
| MoMo, VietQR/payOS/SePay thật | Ngoài phạm vi đồ án; interface mở rộng, không gọi API thật. |
| Thu tại quầy | Lễ tân ghi nhận thu tiền mô phỏng, có phân quyền và nhật ký. |
| Vercel + Azure | Cho phép triển khai demo trực tuyến có HTTPS; chế độ mô phỏng vẫn hoạt động an toàn. Không dùng tài khoản/dữ liệu của khách thật. |

P0 của đồ án = mọi chức năng cốt lõi theo Phụ lục A–J và K, không bao gồm bước tích hợp nhà cung cấp bên ngoài khi thiếu thông tin cấu hình. “Đã tích hợp code”, “đã test mock”, “đã test sandbox”, “đã test Google thật” là các trạng thái báo cáo khác nhau; không đánh đồng.

## K.2. Môi trường và cấu hình bắt buộc

Tách mục đích ứng dụng APP_MODE khỏi NODE_ENV:
- APP_MODE=local: chạy máy cá nhân, có mock payment, email console; chỉ bind localhost hoặc mạng dev được kiểm soát. NODE_ENV=development.
- APP_MODE=demo: chạy Vercel/Azure để trình diễn, NODE_ENV=production để hưởng cấu hình runtime an toàn, payment mock vẫn được phép khi DEMO_PAYMENTS_ENABLED=true. Không bật email console trên bản public; không xuất OTP vào log cloud.
- APP_MODE=real (hoặc giá trị khác): bản đồ án từ chối khởi động; việc thương mại hóa là phiên bản khác cần phê duyệt và thay đổi có kiểm thử.
- Không tự bật mock trong môi trường không hợp lệ. Không tích hợp URL thanh toán live hoặc thông tin ngân hàng thật. Từ chối khởi động nếu provider thật/live được cấu hình, nếu secret thiết yếu thiếu/không an toàn, hoặc console email trên demo public.
- Chế độ demo: từ 3.4 bỏ thanh banner toàn trang theo yêu cầu chủ dự án; thông báo ngắn dưới tìm phòng và chân trang xác định đây là website trải nghiệm, không cung cấp lưu trú hoặc thu tiền thật; giữ cảnh báo rõ tại checkout, kết quả và phiếu. Chỉ nhập thông tin khách test; không yêu cầu CCCD thật, dữ liệu thẻ, mật khẩu ngân hàng, OTP ngân hàng.
- Seed chỉ chạy theo lệnh riêng trên DB đồ án đã kiểm tra tên/môi trường và xác nhận; không seed đè. Tài khoản nhân viên test cấp mật khẩu mạnh riêng qua biến môi trường, không công khai mật khẩu Admin hoặc đăng nhập tự động bằng quyền Admin. Test CI dùng database riêng, có thể xóa database test đã xác minh.
- Local chạy không cần secret nhà cung cấp; script setup tạo SESSION_SECRET, OTP_HMAC_KEY, MOCK_WEBHOOK_SECRET ngẫu nhiên, lưu .env (gitignore), sinh/nhập mật khẩu demo và hướng dẫn người chạy. .env.example không có giá trị secret thật.

Bổ sung vào .env.example và validate bằng Zod lúc khởi động:

```dotenv
APP_MODE=local
DEMO_PAYMENTS_ENABLED=true
PAYMENT_PROVIDERS=mock
MOCK_WEBHOOK_SECRET=
GOOGLE_ENABLED=false
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_REDIRECT_URI=http://localhost:5173/api/v1/auth/google/callback
APPLE_ENABLED=false
APPLE_CLIENT_ID=
APPLE_TEAM_ID=
APPLE_KEY_ID=
APPLE_PRIVATE_KEY=
APPLE_REDIRECT_URI=
EMAIL_PROVIDER=console
FRONTEND_ORIGIN=http://localhost:5173
PUBLIC_API_URL=http://localhost:5173/api/v1
DEMO_DATA_ONLY=true
```

APP_MODE=demo thay FRONTEND_ORIGIN, PUBLIC_API_URL và GOOGLE_REDIRECT_URI bằng domain frontend HTTPS cố định (không wildcard và không tự suy ra từ Host/path do client gửi). Chỉ secrets ở Azure App Settings/Key Vault, không trong VITE_*, frontend bundle hoặc repository. Vite local proxy /api sang localhost:4000; Vercel rewrite /api sang Azure, giữ cookie host-only. Cookie phiên HttpOnly, SameSite=Lax, Path=/, Secure trên HTTPS; local HTTP không bật Secure nếu trình duyệt không hỗ trợ. CORS allowlist chính xác, CSRF với request thay đổi dữ liệu; ngoại lệ callback OAuth theo state/nonce và webhook theo chữ ký, không miễn kiểm tra chung.

## K.3. Thanh toán mô phỏng có backend thật

### K.3.1. Giao diện và luồng

1. Người dùng đã xác minh chọn phòng, ngày, số khách, liên hệ test. Backend tính giá và giữ phòng 15 phút; không tin số tiền client.
2. Checkout hiển thị số tiền VNĐ, mã đặt, hạn giữ và 3 lựa chọn:
   - Chuyển khoản ngân hàng / QR — mô phỏng.
   - Ví MoMo — mô phỏng.
   - VNPAY — mô phỏng (nếu VNPAY sandbox được bật thì có mục riêng “VNPAY Sandbox”).
3. Trang thanh toán demo tự thiết kế, không sao chép chính xác trang ngân hàng/ví và không yêu cầu thông tin ngân hàng. QR chỉ mã hóa URL demo hoặc chuỗi phi tài chính như VNHotel-DEMO:<mã giao dịch>, không tạo VietQR thanh toán được, không có số tài khoản/QR thật. Hiển thị “Không quét để chuyển tiền”.
4. Trang có các hành động “Mô phỏng thành công”, “Mô phỏng thất bại”, “Mô phỏng hủy”, và có thể mô phỏng chờ xử lý. Mỗi lần tạo giao dịch có mã riêng, lưu SQL. Khách chỉ truy cập giao dịch của chính mình, kiểm CSRF và thời hạn.
5. Backend mock tạo sự kiện server-side với HMAC bằng MOCK_WEBHOOK_SECRET, chuyển qua cùng bộ xử lý settlement mà IPN thật sử dụng; trình duyệt chỉ gửi yêu cầu kịch bản test, không gửi chữ ký, amount, paid_at hay trạng thái booking sử dụng trực tiếp. Không có endpoint tự đặt status tùy ý.
6. Backend kiểm tra signature, provider/ref, amount/currency, event key, trạng thái, thời gian và quyền. Ghi payment_events, payments, booking, lịch sử và outbox trong transaction; xác nhận đúng một lần. Trang kết quả GET /payments/:id hoặc polling, tuyệt đối không dựa vào query URL để xác nhận tiền.
7. Phiếu đặt phòng/biên nhận có nhãn “MÔ PHỎNG”, mã đơn, loại kênh, số tiền, thời gian; không phải hóa đơn/chứng từ thu tiền thật.
8. Thất bại hoặc hủy payment không tự hủy booking ngay nếu hold còn hạn; cho retry theo quy tắc một payment PENDING tại một thời điểm. Hết hold giải phóng kho. Khách hủy booking sau thanh toán dùng policy snapshot 72h/24h; Admin duyệt refund, mock ghi kết quả tự động trong SQL.

### K.3.2. API và mô hình dữ liệu bổ sung

- GET /api/v1/config/public: {appMode, demoPaymentsEnabled, authProviders:{google,apple}, emailRegistrationAvailable, paymentOptions:[{provider,method,label,isSimulated}]}; chỉ trả cấu hình public, không secret.
- POST /api/v1/bookings/:id/payments (Idempotency-Key bắt buộc): {provider:"mock",method:"BANK_QR"|"MOMO"|"VNPAY"} hoặc {provider:"vnpay",method:"VNPAY"} nếu sandbox bật. Trả {paymentId,status,payUrl,expiresAt,isSimulated:true}. Tuân thủ quyền chủ đơn/lễ tân/Admin.
- GET /api/v1/payments/:id: {id,status,bookingStatus,amount,currency,method,provider,isSimulated,expiresAt}; quyền Own/Staff/Admin.
- POST /api/v1/demo/payments/:id/action: {scenario:"SUCCESS"|"FAILURE"|"CANCEL"|"PENDING"}; chỉ APP_MODE local/demo và DEMO_PAYMENTS_ENABLED; xác thực chủ payment, CSRF, idempotency, rate limit; không hỗ trợ thanh toán external/sandbox. Không cho client gửi trạng thái SQL.
- POST /api/v1/payments/webhook/mock: internal/test handler, HMAC và timestamp, event id chống replay. Có thể gọi nội bộ trực tiếp cùng settlement service; nếu route HTTP thì bắt buộc xác minh chữ ký từ raw body và không lộ secret.
- GET /api/v1/payments/vnpay/ipn: chỉ khi bật sandbox, theo Phụ lục F.
- POST /api/v1/bookings/:id/cash-payments: chỉ lễ tân/Admin; phương thức CASH hoặc CASH_BANK_DEMO, số tiền hợp lệ không vượt công nợ; ghi nhận money simulated.
- SQL migration bổ sung cho payments: method, currency (VND), is_simulated (bit true), expires_at, updated_at; thêm khóa duy nhất filtered cho một payment online đang CREATED/PENDING trên đơn (không áp dụng thu quầy/thu thêm đã được duyệt). Không sửa migration đã chạy; đối chiếu schema trước khi thêm.
- Ghi trạng thái CANCEL của payment thành FAILED với reason CANCELLED_BY_TESTER nếu không mở rộng enum; EXPIRED khi hết hạn. Refund mô phỏng cũng ghi is_simulated thông qua payment; báo cáo phải phân biệt rõ “doanh thu mô phỏng”.
- Lock roomtype trước booking rồi payment/refund theo thứ tự ổn định khi cần cả tồn kho và tiền, dùng SQL transaction. Retry cùng Idempotency-Key phải trả kết quả cũ; key trùng với payload khác trả 409; webhook lặp không tạo thêm tiền/refund. Reconcile khi tiền tới muộn: còn phòng và đơn EXPIRED có thể tái xác nhận đúng một lần; hết phòng hoặc đã CANCELLED thì tạo refund 100%. Nếu đã đủ tiền nhưng một payment thứ hai vẫn thành công: không tăng giá/booking; ghi nhận giao dịch dư để Admin xử lý hoàn 100%, tránh xác nhận hai lần. Tổng refund REQUESTED/APPROVED/PROCESSING/SUCCEEDED đang giữ hạn mức không vượt thực thu.

## K.4. Google: đăng nhập/đăng ký bằng tài khoản thật theo cấu hình

Chọn luồng OAuth 2.0 Authorization Code + OpenID Connect server-side; không trộn nhiều SDK/luồng không tương thích. Chỉ scope openid email profile, không yêu cầu thư Gmail, Drive, contacts, mật khẩu Google hay offline access. Không tự tạo tài khoản Google bằng email/mật khẩu ứng dụng.

Cấu hình do chủ dự án làm trên Google Cloud Console / Google Auth Platform:
1. Tạo project VNHotel demo, khai báo tên ứng dụng, email hỗ trợ, branding/audience phù hợp đồ án. External/Testing nếu phù hợp, thêm email người thử nếu cấu hình yêu cầu. Scope đăng nhập cơ bản có ngoại lệ đối với một số hạn chế Testing; đối chiếu chính sách hiện hành, không dựa vào quota hoặc điều kiện xuất bản cho chức năng cốt lõi.
2. Tạo OAuth Client loại Web application. Redirect URI local: http://localhost:5173/api/v1/auth/google/callback (Vite proxy). Demo: https://<domain-vercel-co-dinh>/api/v1/auth/google/callback (rewrite đến backend Azure). URI phải khớp hoàn toàn với cấu hình, không wildcard; dùng domain Vercel đang deploy thực tế, không tự giả định tên miền cũ. Có thể tạo client riêng local/demo. Thêm origin chính xác nếu sử dụng thư viện cần authorized JS origins.
3. Lưu Client ID/Client Secret vào .env local hoặc Azure App Settings; GOOGLE_ENABLED=true. Không commit hoặc gửi key qua UI. Nếu thiếu khóa mà enabled=false thì không ảnh hưởng ứng dụng; enabled=true nhưng cấu hình thiếu trả lỗi cấu hình rõ ràng (fail startup hoặc disabled readiness theo tài liệu), không giả thành công.
4. Trình duyệt bấm nút “Tiếp tục với Google” ở login/register, chuyển tới GET /api/v1/auth/google/start. Backend sinh state và nonce, PKCE S256 nếu thư viện/flow hỗ trợ, lưu giao dịch OAuth có hạn 10 phút, dùng một lần, gắn với trình duyệt và return path allowlist. Chuyển tới Google thật. Callback server kiểm state, đổi code lấy token, dùng thư viện/JWKS đáng tin kiểm chữ ký, issuer, audience, exp, nonce, sub, email_verified. Không tin token do JS giải mã đơn thuần. Không lưu access/refresh token nếu không cần API Google.
5. Tìm bằng (provider=google, provider_subject=sub). Nếu đã liên kết thì đăng nhập, kiểm status ACTIVE/roles. Nếu lần đầu, tạo customer OAuth-only pending profile hoặc onboarding token ngắn hạn gắn phiên, yêu cầu username duy nhất, họ tên nếu thiếu, điện thoại/ngày sinh test theo FR-A06, đồng ý điều khoản. Email do Google xác minh có thể đánh dấu verified khi claim hợp lệ; nếu không thì xác minh OTP. Chỉ cấp quyền đặt phòng sau khi hoàn tất hồ sơ. Không tạo mật khẩu ngẫu nhiên cho tài khoản OAuth-only.
6. Nếu email trùng tài khoản đã có, không tự merge/link; yêu cầu đăng nhập tài khoản VNHotel hiện tại, xác thực lại rồi liên kết qua luồng state riêng. Không nâng quyền nhân viên/Admin bằng social login. Email là thông tin liên hệ, không phải khóa định danh provider.
7. Tạo phiên VNHotel cookie sid; redirect về trang profile completion hoặc trang chủ an toàn. Logout chỉ thu hồi phiên VNHotel; không giả định đăng xuất tài khoản Google. Tài khoản OAuth-only dùng lại Google, hoặc chọn đặt mật khẩu VNHotel bằng xác minh đầy đủ; không reset bằng cách bỏ qua xác minh. Nếu callback lỗi/hủy consent, trả trang đăng nhập có thông báo và lựa chọn username/password.
8. Unit/integration dùng provider fixture xác thực server-side với khóa test riêng, không triển khai OAuth giả ra bản public. Manual test Google thật (khi có credentials): lần đầu đăng ký, lần sau đúng user, hủy consent, email trùng, logout, hết hạn, lỗi callback.

## K.5. Apple: không bắt buộc mua tài khoản cho đồ án

Không dựa vào Apple để hoàn thành bài tập. Khi APPLE_ENABLED=false, giao diện có thể ẩn nút hoặc hiển thị trạng thái không khả dụng kèm lời giải thích; GET/POST route Apple trả 404 (hoặc lỗi PROVIDER_DISABLED rõ ràng theo OpenAPI), không được dẫn tới một màn hình thu mật khẩu Apple giả.

Nếu sau này chủ dự án đã có đủ điều kiện, tích hợp Sign in with Apple chính thức:
- Cần tài khoản Developer phù hợp, App ID đã bật Sign in with Apple, Services ID gắn với app, domain/return URL HTTPS đăng ký, Team ID, Key ID, private key. Xem thủ tục Apple hiện hành; không hứa chỉ cần Apple ID cá nhân là làm được.
- Dùng code flow với client secret JWT ký ES256 ở backend, kiểm tra state, nonce, code, chữ ký ID token JWKS, issuer/audience/expiry/sub; kiểm kiểu email_verified theo claim chính thức. Private key không gửi frontend. Apple có thể gửi response dạng POST; thiết kế giao dịch OAuth tạm thời khi cần qua cookie riêng SameSite=None; Secure trên HTTPS, TTL ngắn và state ràng buộc transaction một lần, không đổi sid chính thành SameSite=None một cách tùy tiện.
- Apple có thể trả email relay và tên chỉ ở lần đầu; lưu dữ liệu hợp lệ lúc đầu, định danh bằng sub, hỗ trợ relay nếu outbound email sender/domain đã đăng ký theo hướng dẫn Apple. Không xem Apple Account là hộp thư OTP; sử dụng email đã xác minh nếu khả dụng.
- Nếu không đủ điều kiện, đừng tạo fake Apple sign-in. Ghi “Apple: chưa cấu hình, không nghiệm thu live” trong PROGRESS.md. Không giữ người dùng khỏi đăng nhập username/password hoặc Google.

## K.6. OTP email, tính riêng tư và hoàn thành demo

- Local: EMAIL_PROVIDER=console cho phép in OTP duy nhất ở terminal backend cục bộ; không trả OTP trong API/HTML, không ghi OTP vào audit_logs hoặc log tập trung. Mã một lần, chỉ HMAC trong auth_challenges, hết hạn 5 phút, giới hạn thử/gửi theo mục 4.2. Reset token ngẫu nhiên, lưu hash, thời hạn 10 phút, tiêu thụ một lần atomically; lưu schema tương ứng.
- Demo trực tuyến: dùng SMTP đã cấu hình (hoặc dịch vụ email test chính thức có inbox giới hạn quyền), gửi tới email người test; không log OTP, không có OTP mặc định 123456 hay bypass cố định, không chia sẻ inbox toàn hệ thống. Nếu chưa có SMTP, email password signup/forgot hiển thị thông báo chưa cấu hình và tắt luồng cần gửi thư; tiếp tục dùng tài khoản demo đã xác minh cấp riêng hoặc Google đã verified; README hướng dẫn cấu hình SMTP. Không dùng chức năng gửi OTP làm email relay tùy ý.
- Vai trò seed: CUSTOMER, RECEPTIONIST, HOUSEKEEPING, ADMIN, giữ phân quyền thực tế; tài khoản xã hội chỉ CUSTOMER. Trên demo chỉ nhập dữ liệu mô phỏng, không lưu số giấy tờ thật; tên, số liên hệ, địa chỉ test không thuộc người thật. Hạn chế thời gian lưu email/id provider của người test; tài khoản test có chức năng xóa/ẩn danh có kiểm soát. Không đưa dữ liệu thật hoặc secret vào slide/chụp màn hình demo.

## K.7. Tiêu chí nghiệm thu bổ sung (phải viết test thật)

| Mã | Kiểm thử | Kết quả bắt buộc |
|---|---|---|
| TC-K01 | Clone sạch, không Google/Apple/VNPAY/SMTP | Local setup, migration, seed, register/OTP, login, booking/payment mock chạy, nút external disabled; đủ 400 phòng. |
| TC-K02 | QR, MoMo, VNPAY demo | Cả 3 kênh có lựa chọn, đúng tổng tiền server, mã giao dịch/biên nhận mô phỏng; không URL/QR thật. |
| TC-K03 | Mock success/failure/cancel/retry | Thành công -> CONFIRMED; thất bại/hủy -> còn hold nếu chưa hết; retry an toàn. |
| TC-K04 | Sửa amount/status/URL, chữ ký sai, webhook replay/đồng thời | Bị từ chối hoặc idempotent; không xác nhận/thu lặp. |
| TC-K05 | Hai khách đặt phòng cuối, tiền tới sau hold, thanh toán dư | Không double-booking; refund/đối soát có lịch sử. |
| TC-K06 | Hủy, duyệt/từ chối hoàn mock | Snapshot chính sách và tổng tiền đúng; chỉ Admin duyệt; không hoàn lặp/vượt thu. |
| TC-K07 | Demo Vercel/Azure NODE_ENV=production, APP_MODE=demo | Cho mock nếu explicit flag, thông báo trải nghiệm và cảnh báo giao dịch thấy rõ; HTTPS/cookie/CSRF đúng; console email và real provider bị chặn. |
| TC-K08 | Google disabled và Google thực sự được cấu hình | Disabled không route giả; fixture test state/nonce/signature/expiry/sub/profile/email collision; manual test thật ghi nhận riêng hoặc ghi chưa chạy. |
| TC-K09 | Apple disabled và cấu hình tùy chọn | Không đăng nhập giả; nếu có tài khoản thật kiểm callback HTTPS, state, relay, lần đăng nhập sau; thiếu credentials không chặn nghiệm thu P0. |
| TC-K10 | OTP local, reset, demo chưa SMTP | OTP không xuất API, reset một lần, thu hồi phiên cũ; không log OTP public; demo seed/Google vẫn dùng được. |
| TC-K11 | Quầy, phân quyền và báo cáo | Lễ tân thu mô phỏng, không quyền với Admin data; khách không xem payment người khác; báo cáo không ghi “doanh thu thật”. |

Điều chỉnh lịch Codex: GĐ 2 thực hiện Google adapter/fixture, TC-K08; manual Google và Apple chỉ kiểm khi có khóa. GĐ 4 phải hoàn thiện cả 3 kênh mock và TC-K02–06; sandbox VNPAY là phần tùy chọn. GĐ 7 Apple tùy chọn; không bắt buộc Apple để đánh dấu P0 đạt. GĐ 8 kiểm TC-K01, K07, K09–11 trên môi trường tương ứng; README có hướng dẫn chạy local không dịch vụ ngoài, hướng dẫn Google OAuth, VNPAY sandbox, APP_MODE=demo và cấu hình SMTP tùy chọn. Tách rõ kết quả PASS, FAIL, SKIPPED_MISSING_CREDENTIALS; không đánh dấu PASS cho test chưa chạy.

## K.8. Nguồn kỹ thuật chính thức để triển khai

- Google OAuth/OpenID Connect: https://developers.google.com/identity/openid-connect/openid-connect
- Google OAuth consent/audience: https://support.google.com/cloud/answer/15549945
- Apple Sign in with Apple for web: https://developer.apple.com/help/account/capabilities/configure-sign-in-with-apple-for-the-web
- Apple cấu hình môi trường: https://developer.apple.com/documentation/signinwithapple/configuring-your-environment-for-sign-in-with-apple
- VNPAY sandbox: https://sandbox.vnpayment.vn/apis/docs/thanh-toan-pay/pay.html

Hướng mặc định đề xuất cho Codex triển khai đồ án; các trang, API và SQL của phần mock vẫn là chức năng thật của website, chỉ giao dịch tài chính là dữ liệu mô phỏng. Trước khi chuyển thành dịch vụ kinh doanh thật phải có đặc tả, dữ liệu, merchant, bảo mật, pháp lý và nghiệm thu riêng.
