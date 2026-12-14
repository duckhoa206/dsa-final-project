# Kiểm thử của A

[Không gian A](../README.md) · [Mã nguồn A](../src/backend/README.md) · [Kiểm thử tích hợp](../../tests/README.md)

A giữ test bảng băm, tra mã và đọc/ghi trạng thái. D duyệt. Bắt đầu với mã hợp lệ, mã đã kết thúc, mã sai, va chạm và tăng kích thước bảng băm. Test phục hồi xuyên qua hạn và hàng chờ đặt ở thư mục kiểm thử tích hợp.

```sh
cmake -S . -B build -DTICKETING_BUILD_HTTP=OFF -DCMAKE_BUILD_TYPE=Release
cmake --build build --config Release
ctest --test-dir build -C Release --output-on-failure
```

- `hash_table` kiểm tra va chạm thật, số nút đã duyệt, cập nhật, xóa và phân lại bucket khi vượt hệ số tải 0,75.
- `snapshot_roundtrip` đi qua `TicketService` với [fixture JSON v1](snapshot_v1.json) có đủ năm trạng thái. Kiểm tra sức chứa, hạn theo cặp hạn/mã, thứ tự chờ, mã cấp tiếp theo, dữ liệu không hợp lệ và việc giữ nguyên trạng thái khi nạp thất bại.
- `direct_hold` kiểm tra hồi quy luồng giữ vé trực tiếp có sẵn.
