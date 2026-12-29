# Lộ trình hoàn thiện VNHotel sau bộ thiết kế

| Giai đoạn | Kết quả trong bộ hồ sơ này | Việc còn lại trước khi triển khai thật |
|---|---|---|
| 1 Khảo sát / SRS | SRS v1.0, 46 BR, 15 NFR, 22 AC, 400 phòng | Duyệt phân bổ và chính sách giả lập |
| 2 Phân tích UML | File Draw.io chỉnh sửa; use case, activity, sequence, state, class và DFD | Review nghiệp vụ với người dùng |
| 3 DB | ERD vật lý, từ điển, SQL schema/seed và giao dịch cốt lõi | Chạy SQL Server 2022 trống, migration/transaction/concurrency test |
| 4 Kiến trúc / API | Modules, OpenAPI, bảo mật, triển khai | Chốt host backend, DB access; chọn adapter Sandbox đầu tiên |
| 5 UI/UX | Wireframe ba portal và responsive | Duyệt thẩm mỹ, ảnh được phép dùng, accessibility test |
| 6 Lập trình | Chưa thực hiện; design không phải sản phẩm chạy thật | Tạo dự án React/Express, tích hợp DB |
| 7 Kiểm thử | Test plan + SQL smoke suite có thể chạy | Unit, integration, concurrency, E2E, security/load; sửa lỗi |
| 8 Triển khai | Deployment design và checklist | Domain/Vercel, backend/DB, HTTPS, monitoring, backup/restore |

## Thứ tự sprint lập trình

1. Khởi tạo repo, migrations, seed 400 phòng; đăng ký/verify OTP/login, phân quyền.
2. Customer portal: tìm kiếm, chi tiết, lọc/quote, profile.
3. Transaction giữ phòng, lịch giá/tồn, payment MOCK test, adapter Sandbox, webhook và worker expiry.
4. Manager portal: duyệt hồ sơ, CRUD loại/phòng/giá/block, phân công nhân viên; check-in/out.
5. Super Admin: user/permission, xét duyệt, audit, payment/refund, báo cáo.
6. Hủy/refund theo snapshot, review/favorites, promotions, outbox email.
7. Kiểm thử bảo mật/toàn trình, responsive, deployment staging, nghiệm thu.

## Quyết định đề xuất cần duyệt

- Phân bổ 150 đơn tiêu chuẩn, 50 đơn cao cấp, 180 đôi, 20 nhân viên. Không dùng thông tin này như số liệu MerPerle công bố.
- Sức chứa đơn 1, đôi 2; chưa có trẻ em bổ sung/giường phụ. Nếu muốn đơn có giường lớn 2 khách, chỉnh max_adults theo nghiệp vụ trước seed.
- Giá giả lập 950k / 1,6 triệu / 1,45 triệu, cuối tuần +15%; staff không giá. Giá hiển thị tổng đã bao gồm các khoản mô phỏng; chưa chốt VAT/phí.
- Check-in 14h, check-out 12h; hủy ít nhất 48h hoàn 100%, muộn hơn 50% trước check-in; sau check-in cần xem xét. Đây là chính sách mẫu, không phải chính sách MerPerle thực tế.
- Lịch giá/tồn 365 ngày từ ngày chạy seed; 30 đêm và 10 phòng tối đa mỗi order.
- Google/Apple cần credential chính thức; payment tiền thật chưa thuộc phạm vi. Chọn cổng Sandbox theo tài khoản merchant có thể đăng ký và tài liệu nhà cung cấp.
- Chưa xác định backend host/DB hosting, domain, email provider, storage và chi phí; không tự mua dịch vụ.
