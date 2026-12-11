# Backend C++ dùng chung

[Trang chính](../../README.md) · [Bộ kiểm thử chung](../../tests/README.md) · [Kế hoạch kỹ thuật](../../ke-hoach-trien-khai-chi-tiet.md)

Cả nhóm dùng chung mô hình lượt giữ, cấu hình khu, trạng thái kết quả và bộ điều phối luồng đặt vé. Đây là nơi thống nhất giao diện giữa các phần. Bộ điều phối gọi các mô-đun do thành viên duy trì tại đường dẫn chính thức của họ.

## Nơi đặt mã

| Đường dẫn | Trách nhiệm |
| --- | --- |
| `src/backend/` ở gốc | Mô hình chung, bộ điều phối và lớp HTTP nhận yêu cầu từ React. |
| [`Huy/src/backend/`](../../Huy/src/backend/README.md) | Bảng băm, tra mã và đọc/ghi trạng thái. |
| [`Khoa/src/backend/`](../../Khoa/src/backend/README.md) | Heap, truy vấn hạn gần nhất và đồng hồ giả lập. |
| [`Thiện/src/backend/`](../../Thiện/src/backend/README.md) | Xác nhận, hủy lượt và nhả vé. |
| [`Quân/src/backend/`](../../Quân/src/backend/README.md) | Hàng chờ, cấp lại vé và công cụ dòng lệnh kiểm tra lõi. |

Backend dùng C++. Khi ghép, cấu hình build trỏ trực tiếp tới các tệp nguồn `.cpp` và header `.hpp` ở vị trí của từng người. Nhóm có thể dùng Crow cho lớp HTTP. Ghi lệnh build và chạy vào đây khi có backend thực thi.

## Giao diện dùng chung

Dùng [quy ước tích hợp A–D](quy-uoc-tich-hop.md) để lấy kiểu dữ liệu C++, giao diện HTTP, mã lỗi, mẫu JSON và ca ghép chuẩn. [Frontend](../../Khoa/src/frontend/README.md) gọi HTTP qua `/api`.
