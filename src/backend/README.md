# Backend C++ dùng chung

[Trang chính](../../README.md) · [Bộ kiểm thử chung](../../tests/README.md) · [Kế hoạch kỹ thuật](../../docs/ke-hoach-trien-khai-chi-tiet.md)

Cả nhóm dùng chung mô hình lượt giữ, cấu hình khu, trạng thái kết quả và bộ điều phối luồng đặt vé. Đây là nơi thống nhất giao diện giữa các phần. Bộ điều phối gọi các mô-đun do thành viên duy trì tại đường dẫn chính thức của họ.

## Nơi đặt mã

| Đường dẫn | Trách nhiệm |
| --- | --- |
| `src/backend/` ở gốc | Mô hình chung, bộ điều phối và lớp HTTP nhận yêu cầu từ React. |
| [`Huy/src/backend/`](../../Huy/src/backend/README.md) | Bảng băm, tra mã và đọc/ghi trạng thái. |
| [`Khoa/src/backend/`](../../Khoa/src/backend/README.md) | Heap, truy vấn hạn gần nhất và đồng hồ giả lập. |
| [`Thiện/src/backend/`](../../Thiện/src/backend/README.md) | Xác nhận, hủy lượt và nhả vé. |
| [`Quân/src/backend/`](../../Quân/src/backend/README.md) | Hàng chờ, cấp lại vé và công cụ dòng lệnh kiểm tra lõi. |

Backend dùng C++17. CMake build trực tiếp các mô-đun trong workspace thành viên. Lớp HTTP dùng Crow.

## Giao diện dùng chung

Dùng [quy ước tích hợp A–D](../../docs/quy-uoc-tich-hop.md) để lấy kiểu dữ liệu C++, giao diện HTTP, mã lỗi, mẫu JSON và ca ghép chuẩn. [Frontend](../../Khoa/src/frontend/README.md) gọi HTTP qua `/api`.

## Chạy mốc giữ vé trực tiếp

Cài trình biên dịch C++17 và CMake 3.18 trở lên. Tầng lưu/nạp dùng nlohmann/json 3.12.0. HTTP cần Asio standalone (đã kiểm với 1.30.2) và Crow 1.3.0. Nếu CMake chưa tìm thấy các gói nlohmann/json hoặc Crow đã cài, lần cấu hình đầu sẽ tải chúng qua Git. Chạy từ thư mục gốc.

```sh
cmake -S . -B build
cmake --build build
ctest --test-dir build --output-on-failure
./build/ticket_http
```

Nếu Asio nằm ngoài đường dẫn hệ thống, truyền `-DASIO_INCLUDE_DIR=<thư-mục-chứa-asio.hpp>`. Để chỉ build CLI và kiểm thử lõi, thêm `-DTICKETING_BUILD_HTTP=OFF` khi cấu hình.

HTTP lắng nghe tại `127.0.0.1:8080`. Mỗi lần khởi động có hai khu A/B, mỗi khu một vé, đồng hồ ở phút 0 và thời lượng giữ 5 phút. Lượt giữ tồn tại trong bộ nhớ của tiến trình.

```sh
curl -i http://127.0.0.1:8080/api/sections
curl -i http://127.0.0.1:8080/api/holds \
  -H 'Content-Type: application/json' \
  -d '{"section_id":"A","customer_id":"an"}'
curl -i http://127.0.0.1:8080/api/holds/1
curl -i http://127.0.0.1:8080/api/sections
```

Lần giữ đầu trả HTTP 201, mã 1 và hạn phút 5. Khu A còn 0 vé, khu B còn 1 vé. CLI dùng cùng lõi, với phiên dữ liệu riêng.

```sh
printf 'next\nhold A an\nlookup 1\nhold B binh\nnext\n' | ./build/ticket_cli
```
