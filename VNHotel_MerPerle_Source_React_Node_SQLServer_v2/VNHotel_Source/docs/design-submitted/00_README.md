# VNHotel — Hồ sơ phân tích và thiết kế hệ thống v1.0

Ngày lập: 29/12/2026. Cơ sở: cuộc trò chuyện “Lập kế hoạch website khách sạn” và các quyết định được người dùng xác nhận.

## Phạm vi

Đây là bộ hồ sơ trước lập trình, không phải website vận hành thật. MerPerle Dalat Hotel chỉ là khách sạn mẫu; không đại diện cho hệ thống nội bộ hoặc số liệu thực tế của khách sạn. Quy mô 400 phòng do người dùng đặt ra; giá, mã phòng, tồn kho, kịch bản giao dịch và dữ liệu khách sạn được tạo giả lập.

## Đọc theo thứ tự

1. `01_SRS.md` — yêu cầu, phạm vi, vai trò, quy tắc và nghiệm thu.
2. `02_Architecture.md` — kiến trúc, bảo mật, luồng giao dịch, triển khai.
3. `diagrams/VNHotel_UML.drawio` — Use Case, Activity, Sequence, State, Deployment, DFD. Mở bằng https://app.diagrams.net/; các trang có thể chỉnh sửa riêng.
4. `diagrams/VNHotel_ERD.drawio` — ERD vật lý có khóa và quan hệ, phân nhóm.
5. `database/Database_Design.md` — từ điển dữ liệu, chuẩn hóa, index, invariants.
6. `database/01_schema.sql` — DDL SQL Server; chạy trên database trống chuyên dùng thử nghiệm.
7. `database/02_seed.sql` — dữ liệu giả lập 400 phòng và lịch tồn/giá.
8. `database/03_booking_transactions.sql` — thủ tục transaction giữ phòng, hết hạn, xử lý kết quả thanh toán đã xác minh.
9. `api/openapi.json` — đặc tả API OpenAPI 3.0; mở với công cụ Swagger Editor hoặc IDE.
10. `ui/index.html` — wireframe tương tác offline, ba cổng người dùng; mở trực tiếp trong trình duyệt. Không chứa dịch vụ đăng nhập/thanh toán thật.
11. `tests/Test_Cases.md` — kịch bản và tiêu chí kiểm thử; `tests/04_smoke_test.sql` — kiểm tra dữ liệu và transaction trong database mới.
12. `03_Roadmap.md` — kế hoạch lập trình, kiểm thử, triển khai và các quyết định còn cần xác nhận trước production.
13. `04_Validation.md` — các kiểm tra đã thực hiện, các giới hạn và phần cần chạy thử sau.

## Khởi tạo database thử nghiệm

Tạo database riêng, ví dụ `VNHotel_Dev`, trong SQL Server Management Studio; chọn đúng database. Dùng SQL Server 2022 hoặc phiên bản tương thích được kiểm tra.

Chạy lần lượt schema, seed, booking_transactions, smoke_test. Các script không tạo database, không xóa database đang có. Không chạy schema hoặc seed trên production. Dữ liệu chỉ là mẫu; cần cấu hình tài khoản thật, OAuth, email, máy chủ thanh toán Sandbox, biến môi trường và hạ tầng trong giai đoạn lập trình.

## Phân bổ mẫu

| Loại | Mã | Số phòng | Bán công khai | Sức chứa người lớn/phòng |
|---|---|---:|---|---:|
| Đơn tiêu chuẩn | SINGLE_STD | 150 | Có | 1 |
| Đơn cao cấp | SINGLE_PREMIUM | 50 | Có | 1 |
| Đôi | DOUBLE | 180 | Có | 2 |
| Nhân viên | STAFF | 20 | Không | 1 |
| Tổng | | **400** | **380** | |

Phòng đơn/đôi được hiểu là sức chứa tối đa 1/2 người lớn; chính sách trẻ em mẫu mặc định chưa cho đặt bổ sung. 20 phòng nhân viên là giả định thiết kế, có thể điều chỉnh thông qua quy trình quản lý công suất. Các phòng này tuyệt đối không xuất hiện trong kết quả tìm kiếm và không thể đặt qua API khách hàng. Không đưa 20 phòng vào mẫu số công suất kinh doanh. 380 phòng bán tối đa 560 người lớn trong một đêm nếu tất cả sẵn sàng.

## Căn cứ

- Cuộc trò chuyện do người dùng cung cấp: https://chatgpt.com/share/6b3323cb-8074-83ee-8be8-c324689b3662
- Bổ sung ngày 29/12/2026: MerPerle Dalat Hotel, 400 phòng gồm phòng đơn thường, đơn cao cấp, đôi và phòng nhân viên.
