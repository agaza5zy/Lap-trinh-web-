# Kiểm tra bộ hồ sơ

Ngày 29/12/2026.

| Hạng mục | Trạng thái |
|---|---|
| Số lượng seed và cờ công khai | PASS kiểm tra tĩnh: 150 + 50 + 180 + 20 = 400; công khai 380; nội bộ 20 |
| Sơ đồ UML | PASS đọc XML: 17 trang; ID/edge hợp lệ và khung phần tử nằm trong trang |
| ERD | PASS đọc XML: 9 trang, 47 bảng, 72 khai báo FK (một số đường quan hệ cùng cha được gom) |
| OpenAPI | PASS parse JSON, 67 path / 74 operation / 40 schema; tham chiếu nội bộ, path parameters và operationId nhất quán |
| Wireframe | PASS Node.js parse JavaScript và chạy hàm render của cả 19 màn hình bằng DOM stub |
| SQL thực thi | CHƯA KIỂM THỬ: kết nối read-only đến SQL Server Express cục bộ thất bại do driver/encryption/SSL. Không đổi cấu hình máy hoặc database. DDL/procedure cần chạy 04_smoke_test.sql trên DEV SQL Server 2022 và thử cạnh tranh trước khi tích hợp |
| Kiểm thử giao diện trực quan và E2E | CHƯA KIỂM THỬ trên trình duyệt thực, chưa có React/Express/backend. Dùng wireframe để duyệt bố cục, sau đó kiểm tra mobile/desktop và accessibility |
| OAuth, OTP, phương thức thanh toán | CHƯA TÍCH HỢP; yêu cầu thông tin cấu hình và tài khoản Sandbox hợp lệ |

Sơ đồ được tạo bằng XML Draw.io chuẩn, chưa mở/render từng trang trong Draw.io. Các bài test tĩnh không thay thế kiểm thử ứng dụng, kiểm tra bảo mật hoặc thực thi SQL. Các bảng và API chức năng mở rộng đã thiết kế, nhưng các transaction hủy/hoàn tiền, phân công phòng và khuyến mãi còn phải cài đặt server-side theo Architecture.
