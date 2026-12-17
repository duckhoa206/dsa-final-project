# Backend C++ dùng chung

[Trang chính](../../README.md) · [Bộ kiểm thử chung](../../tests/README.md) · [Kế hoạch kỹ thuật](../../docs/ke-hoach-trien-khai-chi-tiet.md)

Cả nhóm dùng chung mô hình lượt giữ, cấu hình khu, trạng thái kết quả và bộ điều phối luồng đặt vé. Đây là nơi thống nhất giao diện giữa các phần. Bộ điều phối gọi các mô-đun do thành viên duy trì tại đường dẫn chính thức của họ.

## Nơi đặt mã

| Đường dẫn | Trách nhiệm |
| --- | --- |
| `src/backend/` ở gốc | Mô hình chung, bộ điều phối, HTTP nội bộ Crow và API FastAPI cho React. |
| [`Huy/src/backend/`](../../Huy/src/backend/README.md) | Bảng băm, tra mã và đọc/ghi trạng thái. |
| [`Khoa/src/backend/`](../../Khoa/src/backend/README.md) | Heap, truy vấn hạn gần nhất và đồng hồ giả lập. |
| [`Thiện/src/backend/`](../../Thiện/src/backend/README.md) | Xác nhận, hủy lượt và nhả vé. |
| [`Quân/src/backend/`](../../Quân/src/backend/README.md) | Hàng chờ, cấp lại vé và công cụ dòng lệnh kiểm tra lõi. |

Lõi dùng C++17. CMake build trực tiếp các mô-đun trong workspace thành viên. Crow cung cấp HTTP nội bộ để FastAPI gọi.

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

Crow lắng nghe tại `127.0.0.1:8080`. Mỗi lần khởi động có hai khu A/B, mỗi khu một vé, đồng hồ ở phút 0 và thời lượng giữ 5 phút. Lượt giữ tồn tại trong bộ nhớ của tiến trình C++.

Để chạy bản web với 15 vị trí rải trên sơ đồ, truyền tệp danh sách ghế của frontend khi khởi động Crow. Mỗi vị trí có một vé, gồm cả A và B.

```sh
./build/ticket_http Khoa/src/frontend/src/assets/demo-seats.json
```

Các ví dụ sức chứa hai khu bên dưới dùng lệnh `./build/ticket_http` với cấu hình mặc định.

Dùng Python 3.11 trở lên và uv. Trong terminal khác, mở FastAPI từ gốc repo.

```sh
uv run --project src/backend --locked uvicorn --app-dir src/backend api:app --host 127.0.0.1 --port 8000
```

React và các lệnh kiểm thử HTTP gọi FastAPI tại cổng 8000. Nếu thay đổi địa chỉ Crow, đặt `CROW_BASE_URL` khi chạy FastAPI.

```sh
curl -i http://127.0.0.1:8000/api/sections
curl -i http://127.0.0.1:8000/api/holds \
  -H 'Content-Type: application/json' \
  -d '{"section_id":"A","customer_id":"an"}'
curl -i http://127.0.0.1:8000/api/holds/1
curl -i http://127.0.0.1:8000/api/sections
```

Lần giữ đầu trả HTTP 201, mã 1 và hạn phút 5. Khu A còn 0 vé, khu B còn 1 vé. CLI dùng cùng lõi, với phiên dữ liệu riêng.

```sh
printf 'next\nhold A an\nlookup 1\nhold B binh\nnext\n' | ./build/ticket_cli
```

## Chạy demo World Cup và lưu lượt giữ

Từ thư mục gốc, tạo SQLite và xuất danh sách ghế cho Crow. Chạy lại lệnh nhập sẽ cập nhật danh mục và giữ tệp snapshot.

```sh
python3 src/backend/catalog.py --export-seats src/backend/.local/demo-seats.json
./build/ticket_http src/backend/.local/demo-seats.json src/backend/.local/holds.json
```

Crow nạp lại `holds.json` nếu tệp đã tồn tại. Mỗi lượt giữ thành công tạo hoặc cập nhật tệp này. Dùng đường dẫn snapshot mới khi muốn mở một phiên demo có đủ 15 vé. Nếu tệp hỏng hoặc sức chứa khác danh mục ghế, Crow báo lỗi khi khởi động và giữ lại tệp để kiểm tra.

Ở terminal thứ hai, chạy FastAPI. Ví dụ dưới đây dùng cổng 8001 khi 8000 thuộc dự án khác.

```sh
uv run --project src/backend --locked uvicorn --app-dir src/backend api:app --host 127.0.0.1 --port 8001
```

Ở terminal thứ ba, chạy giao diện. Lệnh `npm ci` chỉ cần sau khi cài lần đầu hoặc khi lockfile đổi.

```sh
cd Khoa/src/frontend
npm ci
BACKEND_URL=http://127.0.0.1:8001 npm run dev
```

FastAPI đọc danh mục vào bộ nhớ khi khởi động. Khởi động lại FastAPI sau khi nhập bản danh mục mới. Có thể đặt `WORLDCUP_DB` để dùng tệp SQLite khác khi kiểm thử.

| API đọc | Dữ liệu |
| --- | --- |
| `GET /api/catalog/matches` | 104 trận, hai đội, sân, ngày địa phương, tỷ số và luân lưu nếu có |
| `GET /api/catalog/statistics` | Bảng chung cuộc, tổng giải và sáu nhóm thống kê |
| `GET /api/catalog/stadiums/metlife` | Sơ đồ MetLife và 15 ghế demo |
| `GET /api/catalog/players?team=ARG` | Hồ sơ đội Argentina, gồm đường dẫn ảnh và ghi công nếu có |

[Bài thực hành SQLite](../../docs/thuc-hanh-sqlite-worldcup.md) có ví dụ tự chạy để xem quan hệ giữa trận, sân và ghế.

## Nhập thống kê đội tuyển và cầu thủ FIFA

Hai tab thống kê dùng 15 nhóm chỉ số từ danh mục World Cup 2026 của FIFA. Script đọc cấu hình nhóm trên FIFA.com, lấy số liệu theo mùa giải từ FIFA Data Hub, rồi lấy ảnh cầu thủ và cờ theo danh sách đội hình FIFA. [Thống kê đội tuyển](https://www.fifa.com/en/tournaments/mens/worldcup/canadamexicousa2026/statistics/team-statistics) · [Thống kê cầu thủ](https://www.fifa.com/en/tournaments/mens/worldcup/canadamexicousa2026/statistics/player-statistics)

Chạy từ thư mục gốc. Tệp tải về mặc định nằm trong `src/backend/.local/fifa/`. Ảnh cầu thủ mặc định được thu nhỏ tối đa 256 px và chuyển sang WebP. Cờ giữ định dạng FIFA cung cấp.

```sh
uv run --no-project --with pillow python src/backend/scripts/fetch_fifa_statistics.py
```

Dùng `--cache-dir` nếu muốn đặt cache ảnh gốc ở thư mục riêng. Dùng `--offline` để dựng lại bộ nhập từ cache hoặc `--full-size` để giữ ảnh gốc trong bộ nhập. Tệp `bundle.json` ghi lại các lượt tải ảnh thất bại. Các chỉ số mà nguồn công khai thiếu giá trị giữ dạng `null` và được hiển thị bằng dấu gạch ngang. Ví dụ, nguồn cầu thủ thiếu số trận giữ sạch lưới và số bàn thua ở nhóm thủ môn, còn nguồn đội tuyển có hai chỉ số này.

Nhập bundle vào SQLite rồi khởi động lại FastAPI để nạp bảng mới.

```sh
python3 src/backend/fifa_statistics.py src/backend/.local/fifa/bundle.json
```

SQLite lưu mỗi nội dung ảnh một lần theo mã SHA-256. Nhập lại cùng bundle cập nhật bảng thống kê và dùng lại ảnh đã có. React đọc hai bảng qua `GET /api/statistics/team` và `GET /api/statistics/player`. Ảnh trong hai bảng và cờ đã bổ sung ở lịch thi đấu được phục vụ từ SQLite qua API local.

Script cũng tạo bảng tổng quan có 48 đội, quy mô giải và sáu bảng dẫn đầu. Bảng chung cuộc dùng kết quả tải từ FIFA Calendar, xếp theo vòng đi tiếp, điểm, hiệu số và bàn thắng. Các trận phân định bằng luân lưu tính là hòa khi cộng điểm. Khi nguồn lịch từ FIFA không mở được, script dùng lịch đã đối chiếu trong danh mục. [Bảng chung cuộc do FIFA công bố](https://www.fifa.com/en/tournaments/mens/worldcup/canadamexicousa2026/articles/final-tournament-standings) · [Trung tâm thống kê FIFA](https://www.fifa.com/en/tournaments/mens/worldcup/canadamexicousa2026/statistics)

Lệnh nhập ở trên cập nhật tổng quan, hai bảng chi tiết và ảnh trong cùng giao dịch. Bundle báo tải thiếu ảnh sẽ bị từ chối. `GET /api/catalog/statistics` phục vụ tổng quan. Thêm `?preview=true` vào URL thống kê đội hoặc cầu thủ để nhận bốn dòng ghi bàn cho trang Lịch thi đấu.
