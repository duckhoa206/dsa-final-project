# Mã dùng chung và điểm tích hợp

[Trang chính](../README.md) · [Bộ kiểm thử chung](../tests/README.md) · [Kế hoạch kỹ thuật](../ke-hoach-trien-khai-chi-tiet.md)

Cả nhóm dùng chung mô hình lượt giữ, cấu hình khu, trạng thái kết quả và bộ điều phối luồng đặt vé. Đây là nơi thống nhất giao diện giữa các phần. Bộ điều phối gọi các mô-đun do thành viên duy trì tại đường dẫn chính thức của họ.

## Nơi đặt mã

| Đường dẫn | Trách nhiệm |
| --- | --- |
| `src/` ở gốc | Mô hình chung, bộ điều phối, điểm khởi chạy và cấu hình tích hợp nếu cần. |
| [`A/src/`](../A/src/README.md) | Bảng băm, tra mã và đọc/ghi trạng thái. |
| [`B/src/`](../B/src/README.md) | Heap, truy vấn hạn gần nhất và đồng hồ giả lập. |
| [`C/src/`](../C/src/README.md) | Xác nhận, hủy lượt và nhả vé. |
| [`D/src/`](../D/src/README.md) | Hàng chờ, cấp lại vé và giao diện dòng lệnh. |

Với Python, tên mô-đun và thư mục nguồn dùng dấu gạch dưới. Các import tích hợp xuất phát từ gốc repo, chẳng hạn mô-đun bảng băm dự kiến ở `A.src.tra_ma.hash_table` và mô hình chung ở `src.model`. Chốt lệnh chạy khi có mã thực tế.

## Giao diện dùng chung

Dùng bản dự kiến ở phần **Hợp đồng API của DSA Core** trong [kế hoạch kỹ thuật](../ke-hoach-trien-khai-chi-tiet.md). Người sở hữu phần thay đổi cập nhật kế hoạch và báo cho thành viên nhận dữ liệu trước khi ghép mã.

| Điểm ghép | Điều cần thống nhất |
| --- | --- |
| A với B và C | Dùng chung `hold_id`, `section_id`, `expires_at` và trạng thái. `lookup(hold_id)` tra cả bản ghi cũ và trả rỗng với mã không tồn tại. |
| B với C | `next_expiring()` xét lượt đang giữ theo thứ tự `(expires_at, hold_id)`. `advance_clock(to_minute)` và `cancel(hold_id)` dùng chung quy tắc nhả vé một lần. Lượt đã hủy vẫn tra được theo mã. |
| C với D | Mỗi vé vừa nhả cấp tối đa một lượt mới cho đầu hàng chờ đúng khu. Lệnh đăng ký chờ nhận mã khu và mã khách. |
| A với D | Lưu thứ tự đăng ký của từng khu. Sau khi nạp, người đầu hàng chờ và kết quả tra gần hạn vẫn đúng. |

Trước khi viết giao diện dòng lệnh, cả nhóm chốt mã lỗi và kết quả trả về, làm rõ phạm vi hủy lượt đang chờ và đồng bộ định dạng lưu với báo cáo. Quy ước mã nguồn hiện ghi JSON.
