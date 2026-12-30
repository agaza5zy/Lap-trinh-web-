# VNHotel · Hướng dẫn đọc nghiệp vụ

Xem [thiết kế và ERD](DESIGN.md) để tra cấu trúc dữ liệu. Các sơ đồ dưới đây tóm tắt đường đi chính khi trình diễn.

## Quyền theo tác nhân

```mermaid
flowchart LR
  V[Người xem] --> T(Tìm phòng và xem lịch giá)
  K[Khách đã xác minh] --> T
  K --> B(Đặt phòng và thanh toán mô phỏng)
  K --> H(Hủy hoặc thay đổi đơn của mình)
  K --> P(Xuất dữ liệu của mình)
  L[Lễ tân] --> Q(Quản lý lưu trú và dịch vụ)
  L --> C(Mở ca, thu và đối chiếu)
  D[Buồng phòng] --> N(Nhận nhiệm vụ và dọn phòng)
  A[Quản trị] --> F(Duyệt hoàn và đối soát)
  A --> R(Quản lý nhân viên và chính sách)
```

## Quan hệ nghiệp vụ

```mermaid
classDiagram
  User "0..1" -- "*" Booking
  Booking "1" *-- "1" BookingItem
  BookingItem "1" *-- "*" RoomNight
  Room "1" -- "*" RoomNight
  RoomType "1" -- "*" Room
  Booking "1" -- "*" Payment
  Payment "1" -- "*" Refund
  Payment "1" -- "*" PaymentEvent
  Room "1" -- "*" HousekeepingTask
  class Booking {
    string code
    string status
    date checkIn
    date checkOut
    int total
  }
  class RoomNight {
    date stayDate
  }
  class Payment {
    int amount
    string status
    string method
  }
```

## Đặt phòng, nhận phòng và hủy

```mermaid
flowchart TD
  A[Chọn ngày và số khách] --> B{Còn cùng một phòng suốt kỳ?}
  B -->|Không| A
  B -->|Có| C[Xác nhận giá và chính sách]
  C --> D{Khóa tồn, kiểm tra lại giá và phòng}
  D -->|Có thay đổi| A
  D -->|Hợp lệ| E[Giữ tối đa 15 phút]
  E --> F{Kết quả mô phỏng}
  F -->|Thử lại trong hạn| E
  F -->|Quá hạn| G[Giải phóng tồn]
  F -->|Thành công hợp lệ| H[Xác nhận đơn]
  H --> I{Khách hủy?}
  I -->|Có| J[Xem tiền hoàn theo chính sách đã lưu]
  J --> K[Xác nhận hủy và giải phóng tồn]
  K --> L{Có khoản cần hoàn?}
  L -->|Có| M[Quản trị duyệt hoặc từ chối]
  L -->|Không| N[Kết thúc]
  I -->|Không| O[Kiểm tra điều kiện nhận và phòng sạch]
  O --> P[Ghi dịch vụ và đối chiếu công nợ]
  P --> Q[Thu tại ca đang mở nếu còn thiếu]
  Q --> R[Trả phòng và tạo việc dọn]
```

## Giao dịch và phòng

```mermaid
stateDiagram-v2
  [*] --> PENDING
  PENDING --> SUCCEEDED : nhận đủ và xác minh
  PENDING --> FAILED : lỗi hoặc hủy mô phỏng
  PENDING --> EXPIRED : hết hạn
```

Nếu tiền đến trễ, kiểm tra lại tồn và trạng thái đơn trước khi xác nhận. Thu dư hoặc không còn phòng cần đối soát. Hoàn tiền được theo dõi riêng.

```mermaid
stateDiagram-v2
  [*] --> REQUESTED
  REQUESTED --> SUCCEEDED : duyệt hoàn mô phỏng
  REQUESTED --> REJECTED : từ chối
```

```mermaid
stateDiagram-v2
  CLEAN --> DIRTY : khách trả phòng
  DIRTY --> CLEANING : nhận việc
  CLEANING --> CLEAN : hoàn tất
```

Tình trạng dọn phòng, hoạt động kinh doanh và lịch khóa bảo trì được lưu riêng. Đêm lưu trú tính từ ngày nhận đến trước ngày trả.

## Bố cục màn hình khách

| Vùng | Máy tính | Điện thoại |
|---|---|---|
| Điều hướng | Thương hiệu, liên kết, tài khoản | Thương hiệu, đăng nhập, menu |
| Tìm phòng | Hai ngày, số khách và nút tìm trên cùng hàng | Hai ngày ở hàng đầu, khách và nút tìm ở hàng sau |
| Danh mục | Bộ lọc và lưới thẻ | Bộ lọc co theo chiều rộng, thẻ xếp dọc |
| Chi tiết | Ảnh, giá, lịch và hành động đặt | Cuộn dọc và mở lịch chọn ngày |

Ảnh chụp từ kiểm thử [máy tính](trang-chu.jpg) và [điện thoại](dien-thoai.jpg).
