# Kiểm thử của B

[Không gian B](../README.md) · [Mã nguồn B](../src/backend/README.md) · [Kiểm thử tích hợp](../../tests/README.md)

B giữ test heap và đồng hồ giả lập. A duyệt. Bắt đầu với heap rỗng, trùng hạn, gỡ phần tử giữa và tiến giờ qua nhiều mốc. Test cho hai khu cùng hết hạn rồi cấp vé lại đặt ở thư mục kiểm thử tích hợp.

## Chạy B01–B02

```sh
cmake -S . -B build/core -DTICKETING_BUILD_HTTP=OFF
cmake --build build/core
ctest --test-dir build/core --output-on-failure
```

`binary_heap` kiểm tra gỡ ở hai hướng vun, thứ tự lấy lượt đến hạn và ánh xạ vị trí sau từng thao tác. Test đối chiếu 5.000 thao tác với `std::set`, seed `230179`. Hai ca dùng lõi thật là `direct_hold` kiểm tra truy vấn hạn trên hai khu và `snapshot_roundtrip` kiểm tra dựng lại heap khi nạp.
