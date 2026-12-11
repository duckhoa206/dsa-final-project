# Kiểm thử tích hợp

[Trang chính](../README.md) · [Mã dùng chung](../src/backend/README.md) · [Kế hoạch kiểm thử](../ke-hoach-trien-khai-chi-tiet.md)

Đặt các ca chạy qua nhiều mô-đun và dữ liệu mẫu nhỏ dùng chung tại đây. D chuẩn bị kịch bản tích hợp hai khu, các thành viên liên quan đối chiếu kết quả mong đợi.

| Những phần phối hợp | Ca cần có |
| --- | --- |
| A, B và D | Lưu rồi nạp lại vẫn tra được mã cũ, xem đúng lượt gần hạn và giữ nguyên thứ tự chờ. |
| B, C và D | Hai khu cùng hết hạn. Mỗi vé được nhả và cấp lại đúng một lần ở đúng khu. |
| A, B và C | Hủy xong vẫn tra được mã cũ. Lượt đã hủy không còn là lượt gần hạn và hạn cũ không nhả thêm vé. |
| Cả nhóm | Kiểm tra bất biến ở lõi C++, rồi chạy luồng chọn khu, giữ, xác nhận và hủy qua HTTP và frontend. |

Test riêng đặt trong [Huy/tests/](../Huy/tests/README.md), [Khoa/tests/](../Khoa/tests/README.md), [Thiện/tests/](../Thiện/tests/README.md) và [Quân/tests/](../Quân/tests/README.md). Tệp kiểm thử C++ dùng tên `test_*.cpp`. Ca kiểm tra 2D/3D nằm trong [kế hoạch frontend](../Khoa/src/frontend/ke-hoach-frontend.md).
