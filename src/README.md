# Mã dùng chung và điểm tích hợp

[Trang chính](../README.md) · [Bộ kiểm thử chung](../tests/README.md) · [Kế hoạch kỹ thuật](../ke-hoach-trien-khai-chi-tiet.md)

Cả nhóm dùng chung mô hình lượt giữ, cấu hình khu, trạng thái kết quả và bộ điều phối luồng đặt vé. Đây là nơi thống nhất giao diện giữa các phần. Bộ điều phối gọi các mô-đun do thành viên duy trì tại đường dẫn chính thức của họ.

## Nơi đặt mã

| Đường dẫn | Trách nhiệm |
| --- | --- |
| `src/` ở gốc | Mô hình chung, bộ điều phối, điểm khởi chạy và cấu hình tích hợp nếu cần. |
| [`Huy/src/`](../Huy/src/README.md) | Bảng băm, tra mã và đọc/ghi trạng thái. |
| [`Khoa/src/`](../Khoa/src/README.md) | Heap, truy vấn hạn gần nhất và đồng hồ giả lập. |
| [`Thiện/src/`](../Thiện/src/README.md) | Xác nhận, hủy lượt và nhả vé. |
| [`Quân/src/`](../Quân/src/README.md) | Hàng chờ, cấp lại vé và giao diện dòng lệnh. |

Với Python, tên mô-đun và thư mục nguồn dùng dấu gạch dưới. Các import tích hợp xuất phát từ gốc repo, chẳng hạn mô-đun bảng băm dự kiến ở `Huy.src.tra_ma.hash_table` và mô hình chung ở `src.model`. Chốt lệnh chạy khi có mã thực tế.

## Giao diện dùng chung

Dùng [quy ước tích hợp A–D](quy-uoc-tich-hop.md) để lấy kiểu dữ liệu, chữ ký hàm, mã lỗi, mẫu JSON và ca ghép chuẩn. Mỗi thành viên test phần mình theo quy ước này trước khi nối với mã của người khác.
