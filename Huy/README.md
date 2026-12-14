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

- [x] Tra đúng mã còn hiệu lực, mã đã kết thúc và mã không tồn tại. Kiểm thử va chạm, tăng kích thước và số nút đã duyệt.
- [x] Qua `TicketService`, lưu/nạp giữ nguyên mã cũ, lượt sắp hết hạn và thứ tự chờ trong fixture.
- [x] Đo MC1 trên 10.000 và 100.000 bản ghi so với quét tuyến tính. [Kết quả và cách chạy](do-hieu-nang/README.md).

Phần A bàn giao MC1/R1 và lưu/nạp JSON v1 cho Nguyễn Hoàng Quân (D) duyệt. Mã chính là [`HoldIndex`](src/backend/tra_ma/hold_index.cpp), [bộ đọc/ghi JSON](src/backend/luu_nap/snapshot.cpp) và [ghép vào `TicketService`](../src/backend/ticket_service_snapshot.cpp). Lõi dựng lại bảng tra, heap của B, số vé còn lại và danh sách chờ từng khu. Fixture kiểm tra thứ tự của danh sách sau khi lưu/nạp. D sẽ ghép thao tác cấp vé từ đầu hàng khi có `WaitQueue`.

[Lệnh chạy kiểm thử](tests/README.md). Bản Release trên Windows với MSVC chạy đạt 3/3 ca CTest.

## Nhật ký AI

Dùng Codex để hỗ trợ hoàn thiện bảng băm, lưu/nạp JSON, kiểm thử và benchmark. Kiểm chứng bằng CTest, đối chiếu từng kết quả tra của bảng băm với quét tuyến tính và lưu số liệu thô của cả hai cách.
