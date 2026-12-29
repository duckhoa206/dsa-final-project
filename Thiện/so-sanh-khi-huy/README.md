# So sánh hai cách xử lý lượt đã hủy

[Thư mục C](../README.md) · [Trang chính](../../README.md) · [Tiến độ](../../docs/ke-hoach-trien-khai-chi-tiet.md#tiến-độ-bàn-giao)

C phụ trách, B phối hợp triển khai và duyệt. Thư mục này lưu mã đo, kết quả và phần giải thích đánh đổi giữa hai cách:

- **Gỡ ngay (eager):** hủy xong gỡ mã khỏi [`ExpiryIndex`](../../Khoa/src/backend/theo_doi_han/README.md). Lõi đang dùng cách này.
- **Xóa lười (lazy):** hủy chỉ đổi trạng thái trong bảng băm. Mục cũ nằm lại heap đến khi truy vấn mới dọn. Cách này chỉ có trong chương trình đo, dùng `std::priority_queue` không kèm chỉ mục vị trí.

## Chạy

```sh
cmake -S . -B build/core-release -DTICKETING_BUILD_HTTP=OFF -DCMAKE_BUILD_TYPE=Release
cmake --build build/core-release --config Release --target benchmark_cancel
./build/core-release/benchmark_cancel
```

## Cách đo

- Dữ liệu dùng seed `230179`, khoảng 10% lượt đang giữ và hạn từ phút 10 đến 309, giống MC1 và MC2. Mỗi quy mô có 8 trạng thái.
- Bốn kịch bản hủy ngẫu nhiên 10%, 50%, 90% số lượt đang giữ, và hủy 50% lượt có hạn sớm nhất.
- Mỗi cách chạy 7 lần, luân phiên thứ tự. Mỗi lần dựng lại cùng trạng thái đầu, việc dựng nằm ngoài vùng đo.
- Đo ba đoạn: cả đợt hủy, lần xem hạn đầu tiên sau đợt hủy, và lấy hết các lượt còn lại theo hạn. Thời gian hủy gồm tra mã, đổi trạng thái và gỡ heap, chưa gồm nhả vé và cấp lại.
- Kết quả của cả hai cách được so với đáp án sắp xếp độc lập, trước khi đo và sau mỗi lần đo.

## Kết quả

Trung vị của 7 lần, tính trung bình cho một trạng thái, đơn vị µs. Mỗi ô ghi gỡ ngay / xóa lười.

| Tổng bản ghi (đang giữ) | Kịch bản | Cả đợt hủy | Xem hạn lần đầu | Lấy hết lượt còn lại | Mục cũ dọn ở lần xem đầu (xóa lười) |
| ---: | --- | ---: | ---: | ---: | ---: |
| 10.000 (1.000) | Ngẫu nhiên 10% | 8,9 / 4,9 | 0,006 / 0,111 | 88,3 / 90,3 | 0,1 |
| 10.000 (1.000) | Ngẫu nhiên 50% | 53,7 / 31,1 | 0,011 / 0,212 | 45,8 / 107,0 | 0,6 |
| 10.000 (1.000) | Ngẫu nhiên 90% | 93,4 / 56,8 | 0,011 / 1,220 | 6,9 / 74,5 | 13 |
| 10.000 (1.000) | 50% hạn sớm nhất | 58,9 / 30,0 | 0,007 / 37,0 | 44,9 / 38,8 | 500 |
| 100.000 (10.000) | Ngẫu nhiên 10% | 280,5 / 103,6 | 0,029 / 0,225 | 1.565 / 1.715 | 0 |
| 100.000 (10.000) | Ngẫu nhiên 50% | 1.466 / 1.014 | 0,038 / 0,474 | 760 / 1.820 | 0,8 |
| 100.000 (10.000) | Ngẫu nhiên 90% | 2.737 / 2.023 | 0,057 / 2,868 | 145 / 1.658 | 6,8 |
| 100.000 (10.000) | 50% hạn sớm nhất | 1.416 / 855 | 0,034 / 673 | 745 / 773 | 5.000 |

Môi trường đo: Linux x86-64, Intel Core i7-13645HX, GCC 15.2.0, bản Release. [Số liệu thô](ket-qua-sau-dot-huy.csv) ghi tổng của 8 trạng thái theo ns.

## Nhận xét

- Xóa lười hủy nhanh hơn ở mọi kịch bản vì không phải vun lại heap.
- Đổi lại, lần xem hạn đầu tiên phụ thuộc vào số mục cũ nằm trên đỉnh. Khi hủy đúng nhóm hạn sớm nhất ở mốc 100.000, xóa lười phải dọn 5.000 mục và mất 673 µs, còn gỡ ngay mất 0,034 µs.
- Hủy ngẫu nhiên ít khi chạm đỉnh heap nên lần xem đầu của xóa lười vẫn dưới 3 µs. Phần việc bị dồn sang lúc lấy lượt đến hạn, rõ nhất khi hủy 90%.
- Gỡ ngay hợp với hệ thống xem hạn liên tục và cần độ trễ đều. Xóa lười hợp khi hủy hiếm, hoặc khi chấp nhận một lần truy vấn chậm để đợt hủy nhanh hơn.

Giới hạn: lần xem hạn đầu của gỡ ngay chỉ vài chục ns, gần độ phân giải của đồng hồ, nên chỉ dùng để so bậc độ lớn. Thời gian hủy ở mốc 100.000 dao động giữa các lần chạy, trong khi thứ tự hơn kém giữ nguyên qua bốn lượt chạy thử.
