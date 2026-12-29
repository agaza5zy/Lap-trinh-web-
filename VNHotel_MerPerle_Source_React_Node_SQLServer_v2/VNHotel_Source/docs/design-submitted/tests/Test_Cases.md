# Test plan / tiêu chí nghiệm thu VNHotel

**Status:** đặc tả kiểm thử, chưa thực thi E2E vì chưa có application. Smoke SQL được cung cấp để chạy trên database DEV mới. Các ca dưới đây cần verification evidence (actual, date, screenshot/log, pass/fail) trong sprint kiểm thử.

| ID | Requirement | Tiền điều kiện / thao tác | Kết quả mong đợi |
|---|---|---|---|
| TC01 | AC01 | Đăng ký email chưa dùng; nhập OTP đúng trong 5 phút | ACTIVE, duy nhất một account |
| TC02 | AUTH01–02 | Username/email trùng, password không hợp lệ | Validation chung; không duplicate |
| TC03 | BR04 | Nhập OTP sai 5 lần; mã hết hạn; nhập lại mã đã dùng | Từ chối, rate limit, không kích hoạt hai lần |
| TC04 | AC02 | Đăng nhập username/email đúng/sai; tài khoản LOCKED | Đúng được phiên; sai/locked từ chối, không leak email |
| TC05 | AC03 | Quên mật khẩu, verify OTP, reset grant, replay grant | Reset thành công một lần, revoke session cũ |
| TC06 | AC04 | Google/Apple provider hợp lệ | Xác thực subject; account mới hoặc account đã liên kết |
| TC07 | BR07 | OAuth state/nonce sai, token hết hạn, email trùng account khác | Không đăng nhập/liên kết trái phép |
| TC08 | AC05 | Tìm Đà Lạt, ngày hợp lệ, 2 khách 1 phòng | Chỉ khách sạn công khai đủ tồn cả kỳ |
| TC09 | AC06 | Lọc loại, giá/tiện nghi; ngày cuối tuần | Giá từng đêm và tổng khớp server, phân trang |
| TC10 | BR19–21 | Ngày quá khứ, checkout <= checkin, vượt sức chứa | 422 không giữ tồn |
| TC11 | AC16 | Chạy seed, đếm mã phòng và type | 150+50+180+20=400; 380 công khai, 20 nội bộ |
| TC12 | AC17 | Tìm STAFF hoặc gửi room type STAFF trực tiếp | Không hiện, API từ chối, không tạo booking |
| TC13 | AC07 | Mở hai client, đặt cùng room cuối vào cùng ngày, gửi đồng thời | Chỉ 1 thành công, 1 conflict, available=0 không âm |
| TC14 | AC07/BR39 | 2 đêm có tồn 1 và 0; yêu cầu 1 | Toàn bộ rollback, đêm đầu không reserve |
| TC15 | AC08/18 | Tạo hold 2 đêm, replay cùng idempotency key | Một booking, snapshot 2 đêm, cùng mã; cùng key khác payload 409 |
| TC16 | AC18 | Chờ 15 phút, worker chạy lặp | EXPIRED, release reserve một lần, không ảnh hưởng checkout date |
| TC17 | AC09 | Payment Sandbox thành công đủ tiền, còn hạn, signature hợp lệ | Payment SUCCEEDED, booking CONFIRMED; reserved→sold |
| TC18 | AC10 | Gửi cùng webhook hai lần | Idempotent; không thêm sold hoặc outbox trùng |
| TC19 | BR28–29 | Return URL báo success nhưng không có webhook; signature sai | Không confirm; reject webhook |
| TC20 | BR27–32 | Amount/currency lệch, transaction id trùng khác payment | Không confirm; REVIEW hoặc lỗi đối soát |
| TC21 | AC19 | Webhook success sau expiry, hoặc payment thứ hai success | Không resurrect/overbook; refund REQUESTED |
| TC22 | BR24–25 | Webhook và expiry chạy đồng thời tại biên thời hạn | Một transition hợp lệ; reserve/sold không double adjust |
| TC23 | AC20 | Sửa giá sau khi đặt | Snapshot và tổng booking cũ giữ nguyên |
| TC24 | AC11 | Customer A truy cập booking B bằng ID đoán | 404/403; không lộ dữ liệu |
| TC25 | BR33 | Hủy pending; confirmed trước 48h; muộn hơn; hủy lặp | Release đúng một lần, refund theo snapshot, lịch sử audit |
| TC26 | PAYMENT09/10 | Refund retry; cố refund vượt tổng đã nhận | Không double refund, từ chối vượt |
| TC27 | AC13 | Manager A gửi hotelId B hoặc roomType của B vào API A | 404/403; composite FK/service không cho cross-tenant |
| TC28 | AC14 | Submit application chưa duyệt; duyệt/từ chối, đình chỉ | Không public trước duyệt; đình chỉ chặn hold mới |
| TC29 | ROOM09 | Block bảo trì quá số available; block có đủ | Reject trường hợp đầu; sau block cập nhật available |
| TC30 | AC12/21 | Staff đúng hotel check-in đơn confirmed và gán 1 room đúng type | CHECKED_IN; stay time; room OCCUPIED; không gán staff room |
| TC31 | AC21 | Hai check-in đồng thời gán cùng room trùng kỳ | Một thành công; transaction từ chối chồng |
| TC32 | AC12 | Check-out chưa check-in, staff khác hotel | Từ chối; check-out đúng ghi thời điểm và CLEANING |
| TC33 | STAFF | Phân công phòng staff cho nhân viên, trùng lịch | Chỉ STAFF, đúng hotel; không overlap, không doanh thu |
| TC34 | BR34–35 | Review đơn chưa hoàn thành hoặc review lần 2 | Từ chối; chỉ một review completed |
| TC35 | PROMOTION | Coupon hết hạn/đã dùng hết/một lượt cuối bị tranh chấp | Không giảm vượt điều kiện hoặc usage limit |
| TC36 | NOTIFICATION | Worker gửi email sau commit, provider lỗi rồi retry | Không gửi trước commit; retry có khóa idempotency |
| TC37 | NFR07 | Test dữ liệu SQLi và HTML script vô hại trong trường input ở staging | Parameterized query, encoding; không thực thi |
| TC38 | NFR04/05 | Cookie auth mutation không CSRF, CORS origin lạ | Từ chối; backend kiểm quyền độc lập |
| TC39 | NFR06/07 | Gửi request auth/OTP dồn dập trong lab | 429, lock/cooldown theo chính sách, không leak account |
| TC40 | NFR14 | Admin duyệt/sửa quyền, xem log | Audit actor/action/entity/time; không secret/OTP |
| TC41 | AC15 | Trang chủ, search, booking, portal ở 360/768/1440px | Không tràn, phím tab, focus và labels hoạt động |
| TC42 | NFR01 | Load test staging 50 concurrent, search + read endpoints | Đo P95, error rate; mục tiêu P95 <2s |
| TC43 | NFR13 | Backup, restore vào DB cô lập, kiểm count/checksum | Restore thành công, không lộ credential |
| TC44 | AC22 | Dashboard giao dịch MOCK/Sandbox | Nhãn mô phỏng rõ, không gọi production hoặc tính tiền thật |
| TC45 | NFR15 | API crash sau payment commit nhưng trước email | Outbox retry; booking vẫn nhất quán |
| TC46 | AC17 | Gửi request booking 2 room types giống hotel khác và rate plan cross-hotel | Từ chối; không giữ phòng |
| TC47 | USER | Đổi email/email recovery phải OTP mới | Không mất quyền truy cập hoặc chiếm account |
| TC48 | ADMIN | Manager tự đổi role thành SUPER_ADMIN | Từ chối; chỉ thao tác quyền được cấp và audit |

## Kiểm thử cạnh tranh (TC13/14/22/31)

Trong database test mới, đặt một ngày còn đúng 1 phòng bằng giao dịch fixture. Dùng hai kết nối độc lập và barrier để gửi cùng thời điểm. Kiểm sau khi cả hai hoàn tất: số booking hợp lệ đúng 1, tồn kho không âm, tổng reserved/sold cân đối. Với expiry/payment dùng hai kết nối gọi procedures cùng booking; assert trạng thái cuối và history chỉ một transition, refund late nếu cần. Với room assignment kiểm overlap [start,end) bằng transaction lock room. Không chạy các ca race ở production.

## Gate trước phát hành

- Tất cả AC Must pass; không lỗi critical/high security; test cạnh tranh pass.
- OAuth/OTP/Sandbox chạy có credential thật của test environment và log xác minh.
- Kiểm tra DB backup/restore, browser mobile, lỗi mất mạng, retry/idempotency.
- Không config tiền thật. Không bật Google/Apple nếu chưa đăng ký provider chính thức.
