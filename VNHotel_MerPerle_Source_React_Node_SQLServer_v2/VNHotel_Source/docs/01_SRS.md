# Software Requirements Specification — VNHotel

**Phiên bản 1.0 — đặc tả thiết kế.** Mô hình multi-hotel; tiếng Việt, VND, ngày lưu trú theo Asia/Ho_Chi_Minh; timestamp lưu UTC. React + HTML/CSS/JS, Node.js/Express, SQL Server 2022, Vercel cho frontend. Sandbox thanh toán trong MVP.

## 1. Mục tiêu và phạm vi

VNHotel là nền tảng đặt phòng đa khách sạn, không phải website riêng của một khách sạn. Người chưa đăng nhập được duyệt/tìm kiếm, bắt buộc đăng nhập trước khi giữ phòng. Khách sạn đăng ký qua đơn xét duyệt của Super Admin. Khách sạn mẫu là MerPerle Dalat Hotel (mô phỏng 400 phòng; không tuyên bố số liệu thật).

**MVP:** tài khoản/OTP/Google/Apple; tìm kiếm, chi tiết, loại phòng, giá ngày, tồn; đơn giữ 15 phút, giao dịch Sandbox, hồ sơ/lịch sử; quản lý khách sạn qua duyệt, phân quyền, check-in/out, nhật ký. Hủy và hoàn tiền Sandbox, thông báo, khuyến mãi và đánh giá được thiết kế API/thực thể, có thể triển khai sau luồng MVP cốt lõi. **Ngoài phạm vi ban đầu:** giao dịch tiền thật, xuất hóa đơn thuế chính thức, đồng bộ OTA, đa tiền tệ, chia hoa hồng/đối soát đối tác thật, dịch vụ ngoài lưu trú; chưa tích hợp hệ thống MerPerle thật.

## 2. Đối tượng và quyền

| Tác nhân | Hành động | Phạm vi |
|---|---|---|
| Visitor | Xem/tìm, đăng ký/đăng nhập | Khách sạn đã công khai |
| Customer | Hồ sơ, giữ phòng, thanh toán, hủy, đánh giá | Dữ liệu chính mình |
| Hotel Manager | Hồ sơ khách sạn, loại/phòng, giá/tồn, nhân viên, đơn, báo cáo | Khách sạn được phân công |
| Hotel Staff | Tra cứu đơn, nhận/trả phòng, trạng thái phòng | Khách sạn được phân công; quyền chi tiết |
| Super Admin | Duyệt hồ sơ, đình chỉ, quản trị quyền, giao dịch, đối soát, audit | Toàn nền tảng; MFA |
| Email provider | Nhận yêu cầu gửi email | OTP/thông báo tối thiểu |
| OAuth provider | Google/Apple xác thực danh tính | ID token và subject đã xác minh |
| Payment provider | Sandbox giao dịch, webhook | Mã đơn, số tiền, mã giao dịch |
| Job worker | Hết hạn giữ phòng, thông báo, đối soát | Quyền dịch vụ tối thiểu |

Tài khoản tự đăng ký chỉ nhận Customer. Hotel Manager và Staff nhận quyền qua phân công HotelUsers; mọi thao tác quản lý phải lọc bằng hotel_id từ phân công được kiểm tra server-side. Super Admin không tự đăng ký qua giao diện công khai.

## 3. Phòng mẫu và giả định

| Mã loại | Tên | Số vật lý | Vị trí kinh doanh | Giá mẫu/ngày VND | Người lớn | Trẻ em bổ sung |
|---|---|---:|---|---:|---:|---:|
| SINGLE_STD | Đơn tiêu chuẩn | 150 | Công khai | 950.000 | 1 | 0 |
| SINGLE_PREMIUM | Đơn cao cấp | 50 | Công khai | 1.600.000 | 1 | 0 |
| DOUBLE | Đôi | 180 | Công khai | 1.450.000 | 2 | 0 |
| STAFF | Phòng nhân viên | 20 | Nội bộ, không bán | Không áp dụng | 1 | 0 |

Chọn 20 phòng nhân viên (5% tổng) để có khu lưu trú nội bộ; tỷ trọng phòng đôi cao hơn từng loại đơn phù hợp ưu tiên khách đi hai người. Không có căn cứ về bố trí tầng hoặc nghiệp vụ thực tế của MerPerle; phân bổ mã vật lý S001–S150, P001–P050, D001–D180, NV001–NV020 mô phỏng. Giá ngày thường chỉ là seed; có giá cuối tuần minh họa. Chưa xác nhận chính sách trẻ em, giường phụ, thuế/phí, giờ nhận trả và chính sách hoàn tiền thật. MVP mặc định 14:00 nhận, 12:00 trả; hiển thị rõ để thay đổi theo từng khách sạn.

Tồn bán theo RoomTypeInventory (1 dòng/loại/ngày). Phòng vật lý Rooms sử dụng cho vận hành, không gán khi khách đặt. Nhân viên gán phòng phù hợp khi check-in. Phòng STAFF không có tồn bán, giá công khai hoặc đơn khách; StaffRoomAssignments lưu phân công nội bộ. Công suất kinh doanh = số đêm phòng bán/đêm phòng có thể bán (không gồm STAFF, trừ block bảo trì). Giá tại từng đêm được snapshot.

## 4. Yêu cầu chức năng (giữ mã SRS gốc)

| Nhóm và mã | Yêu cầu chi tiết | Ưu tiên |
|---|---|---|
| AUTH-01–03 | Username + họ tên + email + mật khẩu + xác nhận + đồng ý điều khoản; OTP kích hoạt; đăng nhập username/email + password | Must |
| AUTH-04–05 | Google và Apple OAuth/OIDC; xác thực issuer, audience, expiry, nonce/state; liên kết an toàn | MVP có điều kiện cấu hình |
| AUTH-06–09 | OTP quên mật khẩu, reset bằng chứng thực ngắn hạn, đổi mật khẩu, đăng xuất/thu hồi | Must |
| AUTH-10–11 | Khóa/mở tài khoản, hạn chế thử sai, quản lý phiên và refresh token | Must/Should |
| USER-01–07 | Xem/sửa hồ sơ, điện thoại/ảnh, quản lý email và OAuth đã xác minh, lịch sử phiên | Must/Should |
| SEARCH-01–04 | Tìm tên, địa điểm, địa chỉ, check-in/check-out | Must |
| SEARCH-05–11 | Lọc giá/sao/tiện ích/loại phòng; sắp xếp giá/đánh giá; chỉ đưa tồn hợp lệ cả kỳ; phân trang | Must |
| HOTEL-01–06 | Danh sách, chi tiết, ảnh, địa chỉ/bản đồ, chính sách, tiện nghi | Must |
| HOTEL-07–10 | Nộp hồ sơ, chỉnh sửa, gửi duyệt, duyệt/từ chối; đình chỉ không nhận đơn mới | Must |
| ROOM-01–05 | Tạo/sửa loại, ảnh, sức chứa, số lượng; quản lý danh sách phòng vật lý, nội bộ | Must |
| ROOM-06–10 | Lịch giá từng ngày, ngày lễ/cuối tuần, tiện nghi, block bảo trì, lịch tồn | Must |
| BOOKING-01–07 | Chọn khách sạn, loại phòng và gói giá, ngày, số phòng, khách lưu trú, quote | Must |
| BOOKING-08–12 | Giữ 15 phút, mã đơn, trạng thái, hủy, lịch sử; một đơn thuộc một khách sạn | Must |
| PAYMENT-01–04 | Tạo payment và chọn phương thức Sandbox: VNPay/MoMo/ZaloPay/QR/thẻ khi được nhà cung cấp hỗ trợ | Must (ít nhất một adapter Sandbox MVP) |
| PAYMENT-05–08 | Webhook/callback, đối chiếu xác thực số tiền/mã đơn, idempotent, trạng thái, lịch sử | Must |
| PAYMENT-09–10 | Yêu cầu hoàn tiền theo chính sách, bản ghi độc lập, trạng thái | Must/Should |
| STAY-01–06 | Tra cứu đơn đã xác nhận, gán phòng, check-in/out, ghi giờ thực tế, tình trạng và sự cố | Must |
| REVIEW-01–05 | Đánh giá 1–5 sau hoàn tất, sửa theo thời hạn, báo cáo, kiểm duyệt | Should |
| PROMOTION-01–06 | Mã, hạn, số lượt, giá trị, kiểm tra mã, lịch sử dùng | Should |
| NOTIFICATION-01–06 | Email xác thực, đặt, thanh toán, hủy, hoàn tiền; thông báo nội bộ | Must/Should |
| ADMIN-01–11 | Tài khoản, vai trò, duyệt, đình chỉ, giao dịch, hoàn tiền, review, báo cáo doanh thu/đơn/công suất, audit | Must/Should |

### Yêu cầu phi chức năng

| Mã | Tiêu chí thiết kế/đo kiểm |
|---|---|
| NFR-01 | Mục tiêu P95 API thường dưới 2 giây tại tải thử được công bố (ban đầu 50 người đồng thời, dữ liệu seed), không tính OAuth/payment bên ngoài. |
| NFR-02 | Phân trang từ server, mặc định 20, tối đa 100. |
| NFR-03 | Băm password Argon2id hoặc PBKDF2 phù hợp; không plaintext. |
| NFR-04 | HTTPS production, cookies Secure/HttpOnly/SameSite và CORS allowlist. |
| NFR-05 | RBAC + hotel scope kiểm tra tại server và trong transaction nghiệp vụ. |
| NFR-06 | OTP ngẫu nhiên, hash có bí mật server, TTL 5 phút, single-use, retry/rate limits. |
| NFR-07 | Parameterized queries; CSP, encoding, CSRF khi cookie, validate schema, rate limit. |
| NFR-08 | Không để inventory âm với concurrent request; rollback toàn bộ nếu thiếu một đêm. |
| NFR-09 | Webhook ký hợp lệ, duy nhất, đối soát số tiền/đơn/phương thức; retry an toàn. |
| NFR-10 | Responsive từ 360px; keyboard, nhãn và contrast rõ. |
| NFR-11 | Lỗi mô tả được hành động tiếp theo, không lộ bí mật hoặc tài khoản tồn tại. |
| NFR-12 | Phân module; API versioning, migrations, test tự động. |
| NFR-13 | Backup mã hóa, kiểm tra restore; RPO/RTO chốt theo môi trường triển khai. |
| NFR-14 | Audit thao tác quan trọng; không ghi OTP/token/password, giữ thời hạn hợp lý. |
| NFR-15 | Giá, tồn kho, thanh toán và trạng thái nhất quán bằng transaction. |

## 5. Quy tắc nghiệp vụ

| ID | Quy tắc |
|---|---|
| BR-01–02 | Username/email chính duy nhất, không phân biệt hoa thường theo chuẩn hóa. |
| BR-03–04 | Email/password chỉ hoạt động khi xác minh; OTP hết hạn 5 phút, dùng một lần. |
| BR-05–07 | Tài khoản khóa không đăng nhập; RBAC; OAuth không tự liên kết chỉ do email trùng. |
| BR-08–12 | Hotel phải được duyệt và có địa chỉ/loại phòng công khai hợp lệ; đình chỉ dừng đơn mới; phạm vi nhân viên theo hotel. |
| BR-13–15 | Giá dương, số lượng nguyên dương, sức chứa hợp lệ. |
| BR-16–18 | Không overbooking; block không bán; snapshot giá/chính sách. |
| BR-19–21 | Checkout sau checkin, không nhận quá khứ; khách trong sức chứa từng nhóm phòng. |
| BR-22–23 | Đơn có ít nhất một nhóm phòng; mã đặt duy nhất. |
| BR-24–25 | Giữ tồn 15 phút; hết hạn giải phóng đúng một lần. |
| BR-26 | Xác nhận đơn khi backend xác minh thành công đủ tiền trong hạn. |
| BR-27–32 | Payment gắn đơn; không tin trình duyệt; kiểm chữ ký/mã/số tiền/currency/provider; chống lặp; lỗi không xác nhận; refund độc lập. |
| BR-33–35 | Hủy theo snapshot; chỉ hoàn thành mới review; một review/đơn. |
| BR-36 | Mỗi đơn thuộc đúng một khách sạn, các room type và rate plan thuộc chính hotel đó. |
| BR-37 | STAFF không công khai, không được tạo rate bán/tồn bán; chỉ phân công nội bộ. |
| BR-38 | Tồn khả dụng = total - reserved - sold - blocked; mọi thành phần không âm. |
| BR-39 | Khoảng lưu trú [check-in, checkout); checkout không chiếm đêm. |
| BR-40 | Thanh toán đến sau expiry/cancel không phục hồi đơn hoặc giữ phòng; ghi nhận và hoàn tiền/đối soát. |
| BR-41 | Room vật lý được gán khi nhận phòng; cùng một room không được gán cho hai đơn trùng thời gian. |
| BR-42 | Nhân viên chỉ check-in đặt đã xác nhận, check-out đặt đang lưu trú; hỗ trợ NO_SHOW bằng nghiệp vụ riêng có audit. |
| BR-43 | Admin/phân quyền không được sửa khoản tiền đã chốt trực tiếp; điều chỉnh bằng sự kiện nghiệp vụ. |
| BR-44 | Seed và tiền Sandbox chỉ báo cáo mô phỏng, không cộng vào doanh thu tiền thật. |
| BR-45 | Giới hạn quote/stay 30 đêm, tối đa 10 phòng/đơn trong MVP, có thể điều chỉnh. |
| BR-46 | Block hoặc giảm công suất không được làm available âm; staff không chuyển sang bán nếu chưa đổi phân loại có audit. |

## 6. Luồng và ngoại lệ quan trọng

**Đăng ký:** validate → tạo tài khoản PENDING → gửi OTP → kiểm tra OTP và thời hạn → ACTIVE. OTP sai/hết hạn: lỗi chung, gửi lại giới hạn. **Đăng nhập OAuth:** bắt đầu state/nonce/PKCE phù hợp → callback backend → kiểm tra provider → lấy subject → tìm liên kết → nếu email đã thuộc account khác, yêu cầu xác minh/đăng nhập account đó; không nhập mật khẩu Apple/Google tại VNHotel.

**Tìm kiếm:** nhập địa điểm/ngày/số người → backend tính min available xuyên các đêm và tổng giá từ rate → danh sách công khai → khách chọn loại phòng/gói giá. Nếu không đủ phòng, gợi ý ngày/loại khác.

**Đặt và thanh toán:** quote hiển thị giá tạm → khách đăng nhập → transaction kiểm quyền, tồn, giá và snapshot → tăng reserved từng đêm; tạo đơn PENDING_PAYMENT → hiển thị hạn từ server → tạo payment Sandbox → backend xác minh webhook → nếu đúng và còn hạn chuyển reserved thành sold và CONFIRMED → thông báo sau commit. Webhook lặp trả kết quả đã ghi; sai chữ ký từ chối; sai số tiền chuyển đối soát; quá hạn không khôi phục. Job hết hạn chạy định kỳ, không chỉ phụ thuộc trình duyệt.

**Duyệt hotel:** Manager nộp hồ sơ → Admin xem xét → APPROVED hoặc REJECTED có lý do → publish riêng khi đủ thông tin, room/rate/tồn. SUSPENDED không bán đơn mới, vẫn xử lý đơn cũ theo chính sách.

**Check-in/out:** staff tìm mã đơn và xác minh khách → kiểm quyền và trạng thái → chọn Rooms phù hợp (không STAFF, không bảo trì, chưa được gán trùng) → ghi stay và assignment → CHECKED_IN; trả phòng ghi checked_out_at, đổi trạng thái cần vệ sinh → CHECKED_OUT → COMPLETED sau đối soát. Hủy/no-show/hoàn tiền theo chính sách snapshot và quyền.

## 7. Trạng thái

- Account: PENDING, ACTIVE, LOCKED, DISABLED.
- HotelApplication: DRAFT, SUBMITTED, APPROVED, REJECTED; Hotel: DRAFT, ACTIVE, SUSPENDED, ARCHIVED.
- Booking: PENDING_PAYMENT → CONFIRMED → CHECKED_IN → CHECKED_OUT → COMPLETED. PENDING_PAYMENT → EXPIRED/CANCELLED; CONFIRMED → CANCELLED/NO_SHOW theo chính sách. Không tự chuyển EXPIRED thành CONFIRMED.
- Payment: PENDING → SUCCEEDED/FAILED/REVIEW; Refund: REQUESTED → PROCESSING → SUCCEEDED/FAILED. Payment SUCCEEDED có thể thuộc booking EXPIRED/CANCELLED; cần refund riêng.
- Rooms operational: READY, OCCUPIED, CLEANING, MAINTENANCE, INTERNAL. Đây không phải số tồn bán theo ngày.

## 8. Tiêu chí nghiệm thu

AC-01 đăng ký OTP; AC-02 username/password; AC-03 reset OTP; AC-04 OAuth đúng subject; AC-05 tìm địa điểm/ngày; AC-06 xem loại/giá; AC-07 không overbook; AC-08 mã đơn duy nhất; AC-09 trạng thái Sandbox; AC-10 webhook lặp không cộng hai lần; AC-11 xem đơn chính mình; AC-12 nhân viên check-in/out đúng quyền; AC-13 quản lý không truy cập hotel khác; AC-14 Admin duyệt và quản trị; AC-15 desktop/mobile.

Bổ sung AC-16 tổng 400, 380 bán và 20 staff; AC-17 staff không tìm/đặt được; AC-18 giữ phòng các đêm đúng và giải phóng một lần; AC-19 thanh toán trễ không tái xác nhận; AC-20 giá lịch sử không đổi; AC-21 phân bổ vật lý không trùng; AC-22 Sandbox không tiền thật.

Chi tiết tình huống nghiệm thu: tests/Test_Cases.md.
