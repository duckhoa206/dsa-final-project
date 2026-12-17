# Kiểm thử tích hợp

[Trang chính](../README.md) · [Mã dùng chung](../src/backend/README.md) · [Kế hoạch kiểm thử](../docs/ke-hoach-trien-khai-chi-tiet.md)

Đặt các ca chạy qua nhiều mô-đun và dữ liệu mẫu nhỏ dùng chung tại đây. D chuẩn bị kịch bản tích hợp hai khu, các thành viên liên quan đối chiếu kết quả mong đợi.

| Những phần phối hợp | Ca cần có |
| --- | --- |
| A, B và D | Lưu rồi nạp lại vẫn tra được mã cũ, xem đúng lượt gần hạn và giữ nguyên thứ tự chờ. |
| B, C và D | Hai khu cùng hết hạn. Mỗi vé được nhả và cấp lại đúng một lần ở đúng khu. |
| A, B và C | Hủy xong vẫn tra được mã cũ. Lượt đã hủy không còn là lượt gần hạn và hạn cũ không nhả thêm vé. |
| Cả nhóm | Kiểm tra bất biến ở lõi C++, rồi chạy luồng chọn khu, giữ, xác nhận và hủy qua HTTP và frontend. |

Test riêng đặt trong [Huy/tests/](../Huy/tests/README.md), [Khoa/tests/](../Khoa/tests/README.md), [Thiện/tests/](../Thiện/tests/README.md) và [Quân/tests/](../Quân/tests/README.md). Tệp kiểm thử C++ dùng tên `test_*.cpp`. Ca kiểm tra 2D/3D nằm trong [kế hoạch frontend](../docs/ke-hoach-frontend.md).

## Ca hàng chờ và cấp lại

`test_waitlist_release` dùng [waitlist_fixture.json](waitlist_fixture.json): `cancel(1)` cấp lại mã 2 cùng khu A; `cancel(2)` không nhả vé; `advance_clock(9)` hết hạn mã 1 và cấp lại mã 2 với hạn phút 14.

## Ca giữ vé trực tiếp

`test_direct_hold` kiểm tra luồng tạo lượt với hai khu, số vé sau khi giữ, thứ tự ưu tiên lỗi, tra mã và chọn lượt gần hạn khi trùng hạn. Chạy qua CTest theo [README backend](../src/backend/README.md#chạy-mốc-giữ-vé-trực-tiếp). [Fixture giữ vé](direct_hold_fixture.json) dùng để đối chiếu phản hồi HTTP và chạy giao diện ở chế độ **Dữ liệu mẫu**.
