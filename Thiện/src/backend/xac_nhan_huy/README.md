# Xác nhận và hủy lượt giữ

[Mã nguồn C](../README.md) · [Không gian C](../../../README.md) · [Tiến độ](../../../../ke-hoach-trien-khai-chi-tiet.md#tiến-độ-bàn-giao)

C phụ trách và B duyệt. Mã chuyển trạng thái và xác nhận/hủy chính thức nằm ở đây.

1. Nhận bản ghi từ bộ điều phối và trả trạng thái mới theo [quy ước tích hợp](../../../../src/backend/quy-uoc-tich-hop.md). Bộ điều phối ghép phần tra mã của A, heap của B và hàng chờ của D.
2. Thử xác nhận trước hạn, từ chối tại hoặc sau hạn, hủy lặp và tra lại mã cũ. Gọi [luồng nhả vé](../nha_ve/README.md) khi hủy lượt đang giữ thành công.

Đặt test trạng thái và mốc hết hạn trong [Thiện/tests/](../../../tests/README.md).
