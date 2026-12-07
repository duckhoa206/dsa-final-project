# Xác nhận và hủy lượt giữ

[Mã nguồn C](../README.md) · [Không gian C](../../README.md) · [Tiến độ](../../../ke-hoach-trien-khai-chi-tiet.md#tiến-độ-bàn-giao)

C phụ trách và B duyệt. Mã chuyển trạng thái và xác nhận/hủy chính thức nằm ở đây.

1. Dùng kết quả [tra mã của A](../../../A/src/tra_ma/README.md) và cập nhật [tập lượt đang giữ của B](../../../B/src/theo_doi_han/README.md) khi trạng thái đổi. Phạm vi hủy lượt đang chờ cần nhóm chốt theo [kế hoạch](../../../ke-hoach-trien-khai-chi-tiet.md).
2. Thử xác nhận trước hạn, từ chối tại hoặc sau hạn, hủy lặp và tra lại mã cũ. Gọi [luồng nhả vé](../nha_ve/README.md) khi hủy lượt đang giữ thành công.

Đặt test trạng thái và mốc hết hạn trong [C/tests/](../../tests/README.md).
