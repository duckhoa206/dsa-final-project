# Đo tốc độ tra mã

[Thư mục A](../README.md) · [Trang chính](../../README.md) · [Tiến độ](../../docs/ke-hoach-trien-khai-chi-tiet.md#tiến-độ-bàn-giao)

A phụ trách và D duyệt. Lưu mã đo, cấu hình truy vấn, số đo và phần diễn giải về tra mã tại đây.

1. Dùng [mã tra cứu của A](../src/backend/tra_ma/README.md) và [dữ liệu đo dùng chung](../../benchmarks/README.md). Cùng [B](../../Khoa/do-hieu-nang/README.md) thống nhất seed và cách lặp phép đo.
2. Kiểm tra bảng băm và quét tuyến tính trả cùng kết quả, rồi đo ở 10.000 và 100.000 bản ghi theo [kế hoạch](../../docs/ke-hoach-trien-khai-chi-tiet.md).

Giữ mã đo và bảng kết quả của A ở đây. Người tổng hợp dẫn đến bảng này từ kết quả chung.

## Chạy MC1

```sh
cmake -S . -B build -DTICKETING_BUILD_HTTP=OFF -DCMAKE_BUILD_TYPE=Release
cmake --build build --config Release --target benchmark_lookup
./build/benchmark_lookup
```

Với Visual Studio, chạy `./build/Release/benchmark_lookup.exe`. Chương trình in CSV. Mỗi quy mô mô phỏng hai khu với khoảng 10% lượt đang giữ và các lượt còn lại đã hủy hoặc hết hạn. Seed `230179` tạo lô 2.000 truy vấn gồm 1.000 mã có trong dữ liệu và 1.000 mã trượt. Hai cách dùng cùng bản ghi và truy vấn. Chương trình đối chiếu từng bản ghi trả về bên ngoài vùng đo rồi đổi thứ tự chạy hai cách qua 7 lần lặp.

## Kết quả

Windows x64, Intel Core i5-12450H, MSVC 19.51.36260, CMake 4.3.1, bản Release. Thời gian tính theo mili giây cho cả lô 2.000 truy vấn. Khoảng trong ngoặc là min–max của 7 lần chạy. [Số liệu thô](ket-qua-mc1.csv).

| Số bản ghi | Bảng băm, trung vị (min–max), ms | Quét, trung vị (min–max), ms | Nút băm đã duyệt | Bản ghi quét đã duyệt |
| ---: | ---: | ---: | ---: | ---: |
| 10.000 | 0,241 (0,118–0,392) | 11,309 (10,329–13,424) | 1.897 | 15.060.910 |
| 100.000 | 0,420 (0,165–0,686) | 781,114 (702,069–933,127) | 1.574 | 149.725.663 |

R1 tra bằng khóa số nguyên và có thể đọc cả lịch sử sau khi lượt kết thúc. Khi hàm băm phân bố đều, số nút cần duyệt trung bình là O(1) nhờ ngưỡng tải 0,75. Va chạm dồn vào cùng bucket có thể làm một truy vấn mất O(n). Cách dùng danh sách theo bucket cần thêm bộ nhớ cho mảng bucket và liên kết của từng nút. Một lần tăng kích thước phân lại toàn bộ nút, nên tốn O(n) tại thời điểm đó. Khi số bản ghi tăng gấp 10 trong phép đo này, số phần tử quét tăng gần gấp 10, còn bảng băm vẫn duyệt dưới một nút mỗi truy vấn trung bình, tính cả mã trượt.
