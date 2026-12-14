# Nhả vé và cập nhật sức chứa

[Mã nguồn C](../README.md) · [Không gian C](../../../README.md) · [Tiến độ](../../../../docs/ke-hoach-trien-khai-chi-tiet.md#tiến-độ-bàn-giao)

C phụ trách và B duyệt. Mã nhả vé và cập nhật sức chứa nằm ở đây. C cung cấp thao tác này cho luồng hủy và hết hạn.

1. Nhận lượt kết thúc từ [thao tác hủy](../xac_nhan_huy/README.md) hoặc [đồng hồ của B](../../../../Khoa/src/backend/tien_dong_ho/README.md).
2. Nhả tối đa một vé rồi gọi [hàng chờ của D](../../../../Quân/src/backend/hang_cho/README.md). Kiểm tra lượt đã hủy không nhả thêm vé khi đến hạn cũ.

Đặt test sức chứa trong [Thiện/tests/](../../../tests/README.md), test ghép với đồng hồ hoặc hàng chờ trong [tests/ dùng chung](../../../../tests/README.md).
