# A · Tra lượt giữ theo mã

[Trang chính](../README.md) · [Tiến độ bàn giao](../docs/ke-hoach-trien-khai-chi-tiet.md#tiến-độ-bàn-giao)

**Đọc trước khi viết mã:** [Quy ước tích hợp A–D](../docs/quy-uoc-tich-hop.md). Dùng mã số nguyên, giao diện tra mã và mẫu JSON trong tài liệu này để test độc lập.

**Phụ trách:** Châu Kim Huy (A) · **Người duyệt:** Nguyễn Hoàng Quân (D). Đây là nơi A duy trì mã nguồn, kiểm thử, kết quả đo, bài đọc hiểu và nhật ký của mình.

## Bắt đầu

1. Đọc phần tra mã và quy tắc lưu lịch sử trong [đề cương báo cáo](../docs/de-cuong-bao-cao.md).
2. Chuẩn bị dữ liệu mẫu theo quy ước chung, gồm lượt đang chờ, đang giữ, đã xác nhận, đã hủy và hết hạn. Dùng danh sách mã chờ theo khu để kiểm tra sau khi nạp.
3. Tự cài bảng băm cho tra cứu và phối hợp ghép lưu/nạp JSON theo [giao diện dùng chung](../src/backend/README.md).

## Thư mục theo phần việc

| Thư mục | Để gì ở đây |
| --- | --- |
| [`src/backend/tra_ma/`](src/backend/tra_ma/README.md) | Bảng băm và hàm tra lượt giữ. |
| [`src/backend/luu_nap/`](src/backend/luu_nap/README.md) | Đọc/ghi trạng thái. |
| [`tests/`](tests/README.md) | Kiểm thử tra mã, bảng băm và đọc/ghi. |
| [`do-hieu-nang/`](do-hieu-nang/README.md) | Mã đo tốc độ tra mã, cấu hình, số liệu và diễn giải. |

## Nghiệm thu và bàn giao

- [ ] Tra đúng mã còn hiệu lực, mã đã kết thúc và mã không tồn tại. Test va chạm và tăng kích thước bảng băm.
- [ ] Lưu rồi nạp lại vẫn tra được mã cũ, xem đúng lượt sắp hết hạn và giữ nguyên thứ tự chờ.
- [ ] Đo tra cứu ở 10.000 và 100.000 bản ghi so với quét tuyến tính. Viết phần giải thích lựa chọn bảng băm cho báo cáo.

Gửi D đường dẫn pull request hoặc commit, lệnh chạy test và kết quả. Khi ghép, chương trình chung dùng trực tiếp [`Huy/src/backend/`](src/backend/README.md) và liên kết tới số đo của A trong báo cáo nhóm.
