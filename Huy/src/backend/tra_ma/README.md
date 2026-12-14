# Tra lượt giữ theo mã

[Mã nguồn A](../README.md) · [Không gian A](../../../README.md) · [Tiến độ](../../../../docs/ke-hoach-trien-khai-chi-tiet.md#tiến-độ-bàn-giao)

A phụ trách và D duyệt. Bảng băm và hàm tra mã chính thức của A nằm ở đây.

1. Đối chiếu [giao diện dùng chung](../../../../src/backend/README.md) với [B](../../../../Khoa/README.md) về kiểu mã và [C](../../../../Thiện/README.md) về trạng thái lượt giữ.
2. Kiểm tra mã đang giữ, mã đã kết thúc, mã không tồn tại và tra cứu sau khi bảng băm tăng kích thước.

Đặt test va chạm và tra mã trong [Huy/tests/](../../../tests/README.md).

`HoldIndex` bắt đầu với 16 bucket. Mỗi bucket chứa một danh sách các lượt giữ có cùng vị trí băm. Bảng dùng [bước trộn 64 bit của MurmurHash3](https://github.com/aappleby/smhasher/blob/master/src/MurmurHash3.cpp) trên mã số nguyên. Khi bản ghi mới làm hệ số tải vượt 0,75, bảng tăng gấp đôi và phân lại các nút vào bucket mới.

`get(id, visited)` đếm số nút trong bucket đã so mã, kể cả khi tra trượt. Cập nhật trạng thái theo cùng mã giữ lại bản ghi cho lần tra sau. Bộ điều phối chỉ dùng `erase` để hoàn tác thao tác tạo lượt gặp lỗi.
