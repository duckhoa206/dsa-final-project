# Hàng chờ và cấp lại vé theo khu

[Mã nguồn D](../README.md) · [Không gian D](../../../README.md) · [Tiến độ](../../../../docs/ke-hoach-trien-khai-chi-tiet.md#tiến-độ-bàn-giao)

D phụ trách và C duyệt. Mã đăng ký chờ và cấp lại vé chính thức nằm ở đây.

`WaitQueue` là hàng đợi FIFO từng khu: `std::list` giữ thứ tự đăng ký, `unordered_map<hold_id, iterator>` để `remove` O(1). `add` thêm cuối, `pop_next` lấy đầu hàng đúng khu, `replace`/`snapshot` khớp JSON của A.

1. Thống nhất với [C](../../../../Thiện/src/backend/nha_ve/README.md) cách nhận vé vừa nhả và với [A](../../../../Huy/src/backend/luu_nap/README.md) trường lưu thứ tự đăng ký.
2. Thử khách trùng, khu hết vé, hàng rỗng và hai khu cùng có chỗ. Kiểm tra người đến trước của đúng khu nhận vé và thứ tự giữ nguyên sau nạp.

Đặt test thứ tự chờ trong [Quân/tests/](../../../tests/README.md), ca lưu/nạp rồi cấp vé trong [tests/ dùng chung](../../../../tests/README.md).
