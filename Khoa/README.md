# B · Tìm lượt sắp hết hạn

[Trang chính](../README.md) · [Tiến độ bàn giao](../ke-hoach-trien-khai-chi-tiet.md#tiến-độ-bàn-giao)

**Đọc trước khi viết mã:** [Quy ước tích hợp A–D](../src/quy-uoc-tich-hop.md). Dùng đúng thứ tự `(expires_at, hold_id)` và các hàm của `ExpiryIndex`.

**Phụ trách:** Phạm Đức Khoa (B) · **Người duyệt:** Châu Kim Huy (A). Đây là nơi B duy trì heap, đồng hồ, kiểm thử, số đo và bài đọc hiểu của mình.

## Bắt đầu

1. Đọc quy tắc thời gian và trùng hạn trong [đề cương báo cáo](../de-cuong-bao-cao.md).
2. Dùng các mã mẫu để thử gỡ một lượt giữa heap và lấy danh sách lượt đến hạn mà chưa cần gọi mã hủy của C.
3. Tự cài heap theo cặp `(expires_at, hold_id)`. Nối thao tác xem lượt gần hạn và tiến đồng hồ theo [giao diện dùng chung](../src/README.md).

## Thư mục theo phần việc

| Thư mục | Để gì ở đây |
| --- | --- |
| [`src/theo_doi_han/`](src/theo_doi_han/README.md) | Heap, chỉ mục vị trí và thao tác xem hạn gần nhất. |
| [`src/tien_dong_ho/`](src/tien_dong_ho/README.md) | Đồng hồ giả lập và xử lý hết hạn. |
| [`tests/`](tests/README.md) | Kiểm thử heap và các mốc thời gian. |
| [`do-hieu-nang/`](do-hieu-nang/README.md) | Mã đo tốc độ tìm lượt gần hạn và xử lý lượt đến hạn. |

## Nghiệm thu và bàn giao

- [ ] Test heap rỗng, trùng hạn chọn mã nhỏ hơn và gỡ phần tử ở giữa mà vẫn giữ đúng vị trí.
- [ ] Tiến đồng hồ xử lý đủ lượt hợp lệ ở cả hai khu. Lượt đã hủy không xuất hiện khi hỏi hạn gần nhất.
- [ ] Đo tìm lượt gần hạn ở 10.000 và 100.000 bản ghi so với quét tuyến tính. Cùng C đối chiếu hai cách xử lý mục đã hủy.

Gửi A đường dẫn pull request hoặc commit, lệnh chạy test và kết quả. Khi ghép, chương trình chung dùng trực tiếp [`Khoa/src/`](src/README.md). A và người tổng hợp báo cáo có thể xem số đo và diễn giải trong thư mục đo hiệu năng của B.
