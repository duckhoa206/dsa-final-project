# Lưu và nạp trạng thái

[Mã nguồn A](../README.md) · [Không gian A](../../../README.md) · [Tiến độ](../../../../docs/ke-hoach-trien-khai-chi-tiet.md#tiến-độ-bàn-giao)

A phụ trách và D duyệt. Mã đọc và ghi trạng thái chính thức nằm ở đây.

1. Kiểm tra định dạng dự kiến trong [giao diện dùng chung](../../../../src/backend/README.md). Phối hợp với [B](../../../../Khoa/README.md) để dựng lại thứ tự theo hạn và với [D](../../../../Quân/README.md) để khôi phục thứ tự chờ.
2. So sánh kết quả tra mã, lượt gần hạn và người đầu hàng chờ trước và sau khi nạp.

Đặt test đọc/ghi và mẫu riêng trong [Huy/tests/](../../../tests/README.md). Ca phục hồi liên quan nhiều thành viên nằm ở [tests/ dùng chung](../../../../tests/README.md).

`read_snapshot(path)` và `write_snapshot(path, snapshot)` chuyển đổi giữa dữ liệu C++ và JSON UTF-8 theo hợp đồng v1. Khi ghi, hàm đóng tệp tạm rồi đổi tên vào đích để tránh làm mất snapshot cũ nếu lần ghi gặp lỗi.

`TicketService::load(path)` kiểm tra dữ liệu và dựng lại trạng thái trong một đối tượng tạm trước khi đưa vào sử dụng. Lỗi đọc/ghi trả `IO_ERROR`. JSON hoặc dữ liệu nghiệp vụ không hợp lệ trả `INVALID_SNAPSHOT`. Ví dụ dữ liệu và lệnh kiểm tra nằm trong [Huy/tests/](../../../tests/README.md).
