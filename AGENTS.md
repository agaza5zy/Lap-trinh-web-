Nội dung AGENTS.md

- Nguồn yêu cầu: docs/SPEC.md v3.1; mâu thuẫn thì theo thứ tự Phụ lục K > mục 0 > A–J > mục 1–17.

- Route chỉ nhận/trả dữ liệu; nghiệp vụ ở services; SQL ở repositories,
  luôn tham số hóa.

- Mọi endpoint có kiểm tra quyền và quyền sở hữu; mọi input qua Zod.

- Tiền là số nguyên VNĐ tính ở server; thời điểm lưu UTC, ngày lưu trú
  kiểu DATE giờ Việt Nam.

- Không commit secret; không sửa migration đã chạy; không xóa dữ liệu để
  làm test qua.

- Định nghĩa hoàn thành: lint, test, build đạt; README và PROGRESS được cập nhật; phân biệt PASS/FAIL/SKIPPED_MISSING_CREDENTIALS. Không dùng thanh toán thật, không giả OAuth của nhà cung cấp.
