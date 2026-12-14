# Tiến đồng hồ giả lập

[Mã nguồn B](../README.md) · [Không gian B](../../../README.md) · [Tiến độ](../../../../docs/ke-hoach-trien-khai-chi-tiet.md#tiến-độ-bàn-giao)

B phụ trách và A duyệt. Mã cập nhật đồng hồ và xử lý lượt đến hạn nằm ở đây.

1. Lấy lượt đến hạn từ [phần theo dõi hạn](../theo_doi_han/README.md) và gọi [luồng nhả vé của C](../../../../Thiện/src/backend/nha_ve/README.md). Thống nhất với [D](../../../../Quân/src/backend/hang_cho/README.md) mốc tính hạn của lượt cấp mới.
2. Kiểm tra hai khu cùng hết hạn, nhảy nhiều mốc và lặp đến cùng một mốc.

Đặt test đồng hồ trong [Khoa/tests/](../../../tests/README.md), test hết hạn rồi cấp lại vé trong [tests/ dùng chung](../../../../tests/README.md).
