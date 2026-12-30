# Báo cáo kiểm thử tại máy Lenovo

Môi trường Windows x64, Node.js 24.24.0 cục bộ, npm 11, Microsoft SQL Server 2022 Express, ODBC 17 qua Windows Authentication, Playwright trên Edge headless. Dùng dữ liệu mô phỏng. Mốc ghi nhận theo đồng hồ máy ngày 30/12/2026. Không có giao dịch thật.

## Kết quả bản 007

- Đã nâng cấp cả DB demo và DB thử nghiệm đến 007. Seed nhận diện dữ liệu sẵn có. ESLint, 10 tệp Vitest với 29/29 kiểm thử và Vite build đều đạt. Đã đọc lại OpenAPI YAML gồm 93 đường dẫn.
- Edge đạt 4/4. Sau khi thu gọn thanh chọn ngày và giới hạn lựa chọn 30 đêm, đã chạy lại hai kịch bản danh mục và đặt phòng trên Edge, Firefox và WebKit. Mỗi trình duyệt đạt 2/2. WebKit chạy bằng Playwright trên Windows. Chưa kiểm tra trên thiết bị iOS thật.
- operations.test.js kiểm tra xuất JSON đúng chủ tài khoản, xác thực lại, lịch sử nguồn cung, chuyển phòng có hoàn tác, cảnh báo và thử lại thư, tìm kiếm và quyền xem ca, đối chiếu giá và tồn của lịch với tìm kiếm.
- Khi chạy lại, cài các trình duyệt bằng npx playwright install firefox webkit. Đặt PW_BROWSER bằng firefox hoặc webkit rồi chạy npx playwright test -g "responsive|register OTP". Chạy từng trình duyệt riêng vì các ca dùng chung cổng. Bỏ biến này để chạy Edge theo mặc định trên máy hiện tại.

## Bằng chứng các lượt trước bản 007

Các phép đo tải, khôi phục và cài mới dưới đây thuộc bản 006.

| Hạng mục | Trạng thái | Kết quả quan sát |
|---|---|---|
| Cài mới | PASS | npm ci ở thư mục tách biệt, setup --windows, DB _Test mới, 6 migration và 400 phòng. npm cảnh báo về khai báo allowScripts cho hai dependency native. Các thư viện chạy được trên máy này. |
| Chạy lặp | PASS | Cả 6 migration và seed lặp 2 lần trên cả DB demo và test. Kiểm tra checksum khi chạy tiếp. |
| ESLint, Vitest, Supertest, Vite | PASS | npm run check trên bản sạch, 8 tệp test, 19/19 đạt. Bản cuối bổ sung rules.test.js, chạy lại lint, 9 tệp test 22/22 đạt và build thành công. |
| Playwright | PASS | 4/4 trên bản sạch và 4/4 khi chạy lại bản cuối (1,5 phút gồm 61 giây chờ giới hạn IP). |
| Smoke localhost | PASS | GET /, /api/v1/health/ready và /api/v1/rooms đều HTTP 200, danh mục chỉ có 4 hạng bán. |
| Tranh chấp phòng cuối | PASS | Hai tiến trình con dùng hai SPID SQL khác nhau. Một 201, một 409. Kiểm tra thêm cùng khóa, khác chủ đơn và hold hết hạn. |
| Tải cục bộ | PASS ở lượt đo 50 phiên | 50 tài khoản thử với cookie riêng. 50 yêu cầu availability đồng thời p95 621 ms, 50 tạo đơn đồng thời p95 1.818 ms. Không lỗi. Đo từng đợt riêng qua Supertest trên máy local, không đại diện tải dài hạn qua Internet. |
| Sao lưu và khôi phục thử | PASS | COPY_ONLY, CHECKSUM, VERIFYONLY, RESTORE sang DB mới, DBCC CHECKDB và đối chiếu số dòng 9 bảng, 400 phòng. 1.429 ms cho cả script. |
| npm audit --omit=dev | PASS ở thời điểm chạy | 0 lỗ hổng được npm báo. Không thay thế đánh giá bảo mật độc lập. |
| Google thật, SMTP, Azure Blob, Apple, VNPAY sandbox | SKIPPED_MISSING_CREDENTIALS | Không dùng khóa bên ngoài. Apple và VNPAY sandbox là tùy chọn chưa tích hợp. |
| Docker, CI/CD, HTTPS Azure/Vercel | Chưa chạy | Không có Docker CLI trên máy. Không tạo tài nguyên hoặc phát hành. |

### Phạm vi kiểm thử thực tế

- base và auth kiểm tra cấu hình real bị từ chối, health, số phòng 20/110/50/150/70, đăng ký và trùng, OTP một lần, reset và thu hồi phiên, CSRF, Google/Apple tắt, token Google ký thử, hết hạn, nonce, sub, định danh và xung đột email, state gắn trình duyệt.
- inventory và finance kiểm tra ngày, giá lễ, tồn cuối, IDOR, idempotency, mốc 72/24 giờ, ba kênh, thất bại, hủy giao dịch, thanh toán thành công, ký sai, sửa tiền, gửi lặp, tiền muộn, yêu cầu và duyệt hoàn.
- edges kiểm tra cấu hình demo, từ chối ảnh không hợp lệ, giới hạn đăng nhập, tiền tới khi hết phòng, thu dư, từ chối hoặc vượt hạn mức hoàn, email lỗi còn hàng đợi.
- staff, admin và extras kiểm tra check-in, dịch vụ, công nợ, thu vượt, checkout, phòng bẩn và dọn, đánh giá một lần, khóa nhân viên, trùng giá, quyền xem, giới hạn phòng nội bộ, chênh lệch tiền ca, voucher, đổi lịch sai giá và thành công, báo cáo và phản hồi Excel.
- rules kiểm tra tài khoản chưa xác minh, lượt cuối của voucher, giải phóng lượt sau hết hạn, đêm liên tiếp, nhắc ngày đến một lần và no-show trên dữ liệu test đã thay mốc thời gian.
- Playwright kiểm tra trang chủ 1366/768/360 px không tràn, tìm kiếm, chi tiết phòng và tải lại lịch. Kịch bản khách đi qua đăng ký → OTP lấy từ console của tiến trình test → đăng nhập → đặt → mô phỏng QR → hủy. Kịch bản nhân viên kiểm tra từng dashboard và trang cấm. Kịch bản cuối tạo đơn tại quầy → nhận → ăn sáng → thu → trả → cập nhật dọn qua tài khoản khác.

### Lỗi đã gặp và xử lý

- FAIL đăng ký trùng trả 500. Kiểm tra trùng bên trong transaction và trả 409, chạy lại đạt.
- FAIL lần đo tải đầu có 47/50 lỗi và p95 ghi 35.502 ms. Giới hạn tranh chấp cục bộ trước khi giữ kết nối SQL, giữ applock liên tiến trình, gộp batch ghi, tách đợt đo khỏi giới hạn IP. Đo lại bằng 50 phiên như bảng.
- FAIL bản chạy thử restore đầu do thiếu dấu phân cách đường dẫn backup. Đã sửa, khôi phục thành công ở tên mới, không ghi đè.
- FAIL kịch bản quầy chọn nhầm checkbox giữa hai trang và lần khác bị giới hạn IP khi chạy liên tiếp. Chọn theo nhãn và chờ sang cửa sổ kế tiếp, chạy lại đủ 4 ca đạt.

### Phạm vi chưa kiểm chứng

Không kết luận mọi TC trong SPEC đều đạt. Chưa kiểm thử toàn bộ lịch nền xuyên ngày, gián đoạn tiến trình trong từng pha giao dịch, Google live, upload Blob, các môi trường mạng thật, đầy đủ WCAG, Safari trên thiết bị thật, Lighthouse, SAST/DAST độc lập hay năng lực khôi phục dài hạn. Xem PROGRESS.md trước khi trình diễn.

DB khôi phục được giữ tên VNHotel_Lab_6312a3fc_Test_Restore_e61d143c93. File cùng tên đuôi .bak trong thư mục Backup của instance SQLEXPRESS. DB kiểm thử độc lập và DB dùng để chạy cài sạch được giữ lại, không có thao tác DROP.




## Tra cứu kiểm thử theo SPEC

Các nhóm sau chỉ dẫn nơi tìm bằng chứng. Một bài thử có thể kiểm tra một phần của nhiều mã TC.

| Nhóm | Tệp hoặc bằng chứng | Phần cần kiểm tra thêm |
|---|---|---|
| TC-01–05, K08–10 | auth, base, operations | OAuth live, SMTP và nhánh tùy chọn Apple |
| TC-06–11, K01, K05 | inventory, rules, operations, biên bản cài sạch 006 | Cài mới 007 trên Docker và sự cố giữa giao dịch |
| TC-12–17, K02–06 | finance, edges, operations | Phát lại đồng thời ở mọi thời điểm và tình huống mất kết nối |
| TC-18–21, K11 | staff, extras, operations, Playwright | Ca xuyên ngày và bảo trì dài ngày |
| TC-22–26 | auth, staff, admin, edges, extras | Rà soát quyền và bảo mật độc lập |
| TC-27–29 | extras, operations, biên bản tải và restore 006 | Lặp lại tải dài hạn, phục hồi 007 trên máy khác |
| TC-30–31, K07 | Playwright, kiểm tra localhost | HTTPS công khai, kiểm tra bàn phím, ngắt mạng, Vercel và Azure |
| TC-32–33 | edges, admin, operations | SMTP thực tế và gián đoạn khi chuyển phòng |

## Kiểm thử riêng cho nâng cấp trải nghiệm 3.2

- `node --test scripts/test-upgrade.mjs`: kiểm tra mẫu thư xác nhận, ngày, số tiền và khả năng đọc outbox cũ (không cần SQL).
- `npm run build`, sau đó `npx vite preview apps/web --host 127.0.0.1 --port 4175 --strictPort` trong terminal riêng. Chạy `node scripts/test-ui.mjs` (Chromium đã cài bằng Playwright hoặc biến CHROMIUM_PATH trỏ executable). Test UI dùng API mock, không ghi DB; kiểm tra ảnh, danh mục dịch vụ, 3 kênh, thành công/thất bại tại 1280/390 px. Không thay thế test tích hợp SQL.
- Sau khi cập nhật, chạy `npm.cmd run db:test`, `npm.cmd run check` và `npm.cmd run test:e2e` trên máy chủ dự án với .env local. Database kiểm thử riêng, không xóa dữ liệu.

## Kết quả nghiệm thu 3.3 (môi trường xây dựng)

- PASS: npm run lint, npm run build, npm run openapi (105 operations).
- PASS: node --test scripts/test-upgrade.mjs (2/2) và Vitest chọn lọc (3/3: reject real mode, policy boundaries, half open dates; bỏ qua 3 ca tích hợp tương ứng).
- PASS: scripts/test-pms.mjs với Chromium headless và API mock, ADMIN / RECEPTIONIST / HOUSEKEEPING tại 1280, 950, 390px (9/9); kiểm tra menu, báo cáo, lọc đơn, mở ca, lọc và thao tác vệ sinh, tràn viewport và lỗi JS.
- PASS: scripts/test-ui.mjs với Chromium headless và API mock, 1280 và 390px (2/2); ảnh, dịch vụ, thanh toán ba kênh demo và kết quả thành công/thất bại.
- Đã thêm ca kiểm tra SQL thật cho bộ lọc trạng thái, quyền sở hữu và input không hợp lệ trong inventory.test.js. SKIPPED_MISSING_CREDENTIALS: chưa chạy SQL Server, test tích hợp và E2E với API thật. Mock không chứng minh dữ liệu thực ghi vào DB. Chạy test trên DB test tách biệt ở máy chủ dự án. Chưa chạy SMTP/Google live hoặc deploy.
- Hai script mock chạy khi Vite preview tại 127.0.0.1:4175; nếu cần đặt CHROMIUM_PATH trỏ tới executable Chromium đã cài, sau đó chạy node scripts/test-pms.mjs và node scripts/test-ui.mjs.

## 3.4

PASS ESLint, Vite build. Chromium API mock: khách hàng 2/2 (1280px và 390px, không còn banner đầu trang, còn ghi chú trải nghiệm, 3 kênh QR mock giữ cảnh báo); PMS 9/9 (3 vai trò × 3 viewport, không còn banner). Không thay backend từ 3.3. SQL/E2E thật chưa chạy lại; không kết luận nghiệm thu thanh toán thật.
