# A · Tra lượt giữ theo mã

[Trang chính](../README.md) · [Tiến độ bàn giao](../ke-hoach-trien-khai-chi-tiet.md#tiến-độ-bàn-giao)

**Phụ trách:** A · **Người duyệt:** D. Đây là nơi A duy trì mã nguồn, kiểm thử, kết quả đo, bài đọc hiểu và nhật ký của mình.

## Bắt đầu

1. Đọc phần tra mã và quy tắc lưu lịch sử trong [đề cương báo cáo](../de-cuong-bao-cao.md).
2. Thống nhất với [B](../B/README.md) kiểu mã giữ và với [C](../C/README.md) các trạng thái giữ, xác nhận, hủy và hết hạn. Nhận thứ tự chờ từ [D](../D/README.md) để kiểm tra sau khi nạp.
3. Tự cài bảng băm cho tra cứu và phối hợp ghép lưu/nạp JSON theo [giao diện dùng chung](../src/README.md).

## Thư mục theo phần việc

| Thư mục | Để gì ở đây |
| --- | --- |
| [`src/tra_ma/`](src/tra_ma/README.md) | Bảng băm và hàm tra lượt giữ. |
| [`src/luu_nap/`](src/luu_nap/README.md) | Đọc/ghi trạng thái. |
| [`tests/`](tests/README.md) | Kiểm thử tra mã, bảng băm và đọc/ghi. |
| [`do-hieu-nang/`](do-hieu-nang/README.md) | Mã đo tốc độ tra mã, cấu hình, số liệu và diễn giải. |

## Nghiệm thu và bàn giao

- [ ] Tra đúng mã còn hiệu lực, mã đã kết thúc và mã không tồn tại. Test va chạm và tăng kích thước bảng băm.
- [ ] Lưu rồi nạp lại vẫn tra được mã cũ, xem đúng lượt sắp hết hạn và giữ nguyên thứ tự chờ.
- [ ] Đo tra cứu ở 10.000 và 100.000 bản ghi so với quét tuyến tính. Viết phần giải thích lựa chọn bảng băm cho báo cáo.

Gửi D đường dẫn pull request hoặc commit, lệnh chạy test và kết quả. Khi ghép, chương trình chung dùng trực tiếp [`A/src/`](src/README.md) và liên kết tới số đo của A trong báo cáo nhóm.
