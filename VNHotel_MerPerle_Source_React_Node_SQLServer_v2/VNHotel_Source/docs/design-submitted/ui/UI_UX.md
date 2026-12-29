# UI/UX

Mở index.html bằng trình duyệt; đây là wireframe có thể bấm chuyển trang offline, không phải frontend React chính thức. Dữ liệu và các biểu mẫu hoàn toàn mô phỏng; nút yêu cầu dịch vụ thật chỉ hiển thị thông báo minh họa.

## Sitemap

- Customer: Trang chủ → tìm kiếm → chi tiết → quote/đặt → thanh toán → lịch sử; đăng nhập/đăng ký/OTP/reset; hồ sơ, yêu thích, review và thông báo sẽ có page/component khi code.
- Hotel Manager / Staff: tổng quan, loại/phòng vật lý, lịch giá/tồn, booking/check-in/out, phòng staff, hồ sơ; Staff chỉ thấy mục được cấp quyền.
- Super Admin: tổng quan nền tảng, xét duyệt hotel, user/RBAC, giao dịch/refund, audit.

## Thiết kế visual

Màu thương hiệu đề xuất xanh lá đậm (#173F34), xanh chính (#29634D), nền kem (#F7F6F1), màu vàng nhẹ (#B78E54), trắng. Typography Georgia cho heading du lịch, system sans cho nội dung và dashboard. Không sao chép giao diện MerPerle hay một nền tảng độc quyền. Các khung ảnh trong wireframe là placeholder, không phải hình khách sạn thật.

- Responsive: desktop có layout hai cột/sidebar; tablet chuyển lưới 2 cột; mobile form và card 1 cột, navigation scroll theo chiều ngang.
- Desktop target 1440; mobile 360; min button 43px (ngoại trừ thao tác bảng), input có label, focus rõ. Kiểm thử contrast và keyboard khi triển khai React.
- Hiển thị số phòng còn trống trên cả khoảng ngày, không phải tổng vật lý. Giá tổng theo từng đêm, thông báo chính sách hủy và lỗi 409.
- Nút giữ phòng chỉ khả dụng khi đủ dữ liệu và đã đăng nhập. Hạn giữ từ server; khi về payment return URL chỉ hiển thị trạng thái GET backend.
- Không hiển thị STAFF trong Customer. Manager thấy phòng vật lý và phân công staff riêng. Công suất mẫu số 380 phòng kinh doanh.

## Cấu trúc component React dự kiến

AppShell, Header, PortalNav, SearchForm, HotelCard, FilterPanel, HotelGallery, RoomTypeCard, BookingSummary, GuestForm, PaymentMethodSelector, HoldCountdown, BookingStatusBadge, InventoryCalendar, RoomAssignmentDialog, AuditTable, EmptyState, LoadingSkeleton, ErrorBanner.
