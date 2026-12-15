# Đo tốc độ tìm lượt gần hạn

[Thư mục B](../README.md) · [Trang chính](../../README.md) · [Tiến độ](../../docs/ke-hoach-trien-khai-chi-tiet.md#tiến-độ-bàn-giao)

B phụ trách và A duyệt. Lưu mã đo thời gian xem lượt gần hạn, xử lý lượt đến hạn và kết quả của B tại đây.

1. Dùng [heap](../src/backend/theo_doi_han/README.md) và [đồng hồ giả lập](../src/backend/tien_dong_ho/README.md) đã qua kiểm thử. Dùng cùng [dữ liệu đo](../../benchmarks/README.md) và cách lặp như [phép đo của A](../../Huy/do-hieu-nang/README.md).
2. Đối chiếu với quét tuyến tính ở 10.000 và 100.000 bản ghi. Phục hồi cùng trạng thái đầu trước mỗi lần đo thao tác làm đổi dữ liệu.

Giữ mã đo và bảng kết quả của B ở đây. Phối hợp với [C](../../Thiện/so-sanh-khi-huy/README.md) cho phép đo sau đợt hủy.

## Chạy MC2 xem hạn gần nhất

```sh
cmake -S . -B build/core-release -DTICKETING_BUILD_HTTP=OFF -DCMAKE_BUILD_TYPE=Release
cmake --build build/core-release --config Release --target benchmark_expiry
./build/core-release/benchmark_expiry
```

Mỗi quy mô có 16 trạng thái giả lập, dùng quy tắc chọn lượt HELD theo mã của MC1 và seed `230179` để sinh hạn từ phút 10 đến 309. Hai phương án đọc cùng chuỗi 2.000 trạng thái trong mỗi lô. Mỗi phương án chạy 7 lô, luân phiên thứ tự. Việc dựng dữ liệu và đối chiếu toàn bộ kết quả đặt ngoài vùng đo.

| Tổng bản ghi | HELD | Heap, trung vị (min–max), ms | Quét, trung vị (min–max), ms | Ứng viên xét mỗi lô, heap / quét |
| ---: | ---: | ---: | ---: | ---: |
| 10.000 | 1.000 | 0,0015 (0,0014–0,0031) | 0,8017 (0,7913–1,5236) | 2.000 / 2.000.000 |
| 100.000 | 10.000 | 0,0017 (0,0015–0,0018) | 7,0411 (6,9922–7,1580) | 2.000 / 20.000.000 |

Môi trường đo gồm Linux x86-64, Intel Core i7-13645HX, GCC 15.2.0, CMake 4.5.1 và bản Release. [Số liệu thô](ket-qua-mc2-xem-han.csv).

Khi số lượt HELD tăng gấp 10, heap vẫn xem một đỉnh mỗi truy vấn và cách quét xét gấp 10 số ứng viên. Phép đo chỉ tính thao tác xem hạn. Phép đo tiến đồng hồ có cấp lại và phép đo sau đợt hủy sẽ chạy khi ghép nghiệp vụ của C và D.
