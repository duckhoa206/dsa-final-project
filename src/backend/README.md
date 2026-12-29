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

## Kiểm tra R1–R4 qua API và CLI

Khởi động Crow và FastAPI như ở mục [Chạy mốc giữ vé trực tiếp](#chạy-mốc-giữ-vé-trực-tiếp). Chạy Crow bằng `./build/ticket_http` để dùng hai khu A/B, dữ liệu trong bộ nhớ và đồng hồ thủ công. Nếu đang chạy `npm run demo`, dừng phiên đó trước để giải phóng các cổng.

```sh
./build/ticket_http
```

Sau khi mở FastAPI ở cổng 8000, chạy các lệnh sau trong terminal khác.

```sh
base=http://127.0.0.1:8000
curl -i "$base/api/holds" -H 'Content-Type: application/json' -d '{"section_id":"A","customer_id":"an"}'
curl -i "$base/api/waitlist" -H 'Content-Type: application/json' -d '{"section_id":"A","customer_id":"binh"}'
# Chép access_token trong hai phản hồi trên vào hai biến này.
token1=...
token2=...
curl -i "$base/api/next-expiring"
curl -i "$base/api/overview"
curl -i -X POST "$base/api/holds/1/cancel" -H "X-Hold-Token: $token1"
curl -i "$base/api/holds/1"
curl -i "$base/api/clock/advance" -H 'Content-Type: application/json' -d '{"to_minute":5}'
curl -i -X POST "$base/api/holds/2/confirm" -H "X-Hold-Token: $token2"
```

Hai lệnh đầu tạo mã 1 đang giữ và mã 2 đang chờ. Lượt gần hạn nhất ban đầu là mã 1. Hủy mã 1 cấp lại vé cho mã 2, còn tra mã 1 trả `CANCELLED`. Sau khi tiến đúng phút 5, xác nhận mã 2 trả `409 HOLD_EXPIRED`. Xem [hợp đồng đầy đủ](../../docs/quy-uoc-tich-hop.md#giao-diện-http-cho-react).

Chạy kịch bản tương đương bằng CLI với `printf 'hold A an\nwait A binh\nnext\ncancel 1\nlookup 1\nclock 5\nconfirm 2\n' | ./build/ticket_cli`.

## Chạy demo World Cup và lưu lượt giữ

Để chạy cả Crow, FastAPI và Vite trong một terminal, dùng [`npm run demo` từ thư mục gốc](../../README.md#chạy-local). Các bước dưới đây dùng khi cần chạy riêng từng dịch vụ.

Từ thư mục gốc, tạo SQLite và xuất danh sách ghế cho Crow. Chạy lại lệnh nhập sẽ cập nhật danh mục và giữ tệp snapshot.

```sh
python3 src/backend/catalog.py --export-seats src/backend/.local/demo-seats.json
./build/ticket_http src/backend/.local/demo-seats.json src/backend/.local/holds.json
```

Crow nạp lại `holds.json` nếu tệp đã tồn tại. Giữ vé, xếp chờ, xác nhận, hủy và tiến đồng hồ cập nhật tệp này. Dùng đường dẫn snapshot mới khi muốn mở một phiên demo có đủ 30 vé: 15 ghế đơn, 5 vé ở khu 124 và 10 vé ở khu 128. Trường `capacity` trong `demo-seats.json` đặt sức chứa của khu, mặc định là 1. Nếu tệp hỏng, hoặc danh mục mới bỏ khu đã có lượt hay giảm quá số chỗ trống, Crow báo lỗi khi khởi động và giữ lại tệp để kiểm tra.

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
| `GET /api/catalog/stadiums/metlife/pitch-photo` | Ảnh mặt sân WebP từ SQLite khi đã nhập |

Khi đã chọn ảnh mặt sân, cập nhật ảnh và thông tin ghi công vào danh mục rồi khởi động lại FastAPI.

```sh
python3 src/backend/catalog.py --pitch-photo ./mat-san.webp \
  --photo-source 'https://example.com/anh-goc' \
  --photo-author 'Tên tác giả' \
  --photo-license-url 'https://example.com/giay-phep'
```

[Bài thực hành SQLite](../../docs/thuc-hanh-sqlite-worldcup.md) có ví dụ tự chạy để xem quan hệ giữa trận, sân và ghế.

## Nhập thống kê đội tuyển và cầu thủ FIFA

Hai tab thống kê dùng 15 nhóm chỉ số từ danh mục World Cup 2026 của FIFA. Script đọc cấu hình nhóm trên FIFA.com, lấy số liệu theo mùa giải từ FIFA Data Hub, rồi lấy ảnh cầu thủ và cờ theo danh sách đội hình FIFA. [Thống kê đội tuyển](https://www.fifa.com/en/tournaments/mens/worldcup/canadamexicousa2026/statistics/team-statistics) · [Thống kê cầu thủ](https://www.fifa.com/en/tournaments/mens/worldcup/canadamexicousa2026/statistics/player-statistics)

Chạy từ thư mục gốc. Tệp tải về mặc định nằm trong `src/backend/.local/fifa/`. Ảnh cầu thủ FIFA là ảnh toàn thân, script cắt lấy đầu và vai thành ô vuông 192 px dạng WebP để hiện trong khung tròn. Chỉ cần làm lại ảnh của bundle đã tải thì thêm `--photos-only`, số liệu được giữ nguyên. Cờ giữ định dạng FIFA cung cấp.

```sh
uv run --no-project --with pillow python src/backend/scripts/fetch_fifa_statistics.py
```

Thêm `--stats-only` để cập nhật số liệu và đội hình, dùng lại ảnh và cờ từ bundle tại `--output` mà không cần Pillow.

Dùng `--cache-dir` nếu muốn đặt cache ảnh gốc ở thư mục riêng. Dùng `--offline` để dựng lại bộ nhập từ cache hoặc `--full-size` để giữ ảnh gốc trong bộ nhập. Tệp `bundle.json` ghi lại các lượt tải ảnh thất bại. Các chỉ số mà nguồn công khai thiếu giá trị giữ dạng `null` và được hiển thị bằng dấu gạch ngang. Ví dụ, nguồn cầu thủ thiếu số trận giữ sạch lưới và số bàn thua ở nhóm thủ môn, còn nguồn đội tuyển có hai chỉ số này.

Nhập bundle vào SQLite rồi khởi động lại FastAPI để nạp bảng mới.

```sh
python3 src/backend/fifa_statistics.py src/backend/.local/fifa/bundle.json
```

SQLite lưu mỗi nội dung ảnh một lần theo mã SHA-256. Nhập lại cùng bundle cập nhật bảng thống kê và dùng lại ảnh đã có. React đọc hai bảng qua `GET /api/statistics/team` và `GET /api/statistics/player`. Ảnh trong hai bảng và cờ đã bổ sung ở lịch thi đấu được phục vụ từ SQLite qua API local.

Script cũng tạo bảng tổng quan có 48 đội, quy mô giải và sáu bảng dẫn đầu. Bảng chung cuộc dùng kết quả tải từ FIFA Calendar, xếp theo vòng đi tiếp, điểm, hiệu số và bàn thắng. Các trận phân định bằng luân lưu tính là hòa khi cộng điểm. Khi nguồn lịch từ FIFA không mở được, script dùng lịch đã đối chiếu trong danh mục. [Bảng chung cuộc do FIFA công bố](https://www.fifa.com/en/tournaments/mens/worldcup/canadamexicousa2026/articles/final-tournament-standings) · [Trung tâm thống kê FIFA](https://www.fifa.com/en/tournaments/mens/worldcup/canadamexicousa2026/statistics)

Lệnh nhập ở trên cập nhật tổng quan, hai bảng chi tiết và ảnh trong cùng giao dịch. Bundle báo tải thiếu ảnh sẽ bị từ chối. `GET /api/catalog/statistics` phục vụ tổng quan. Thêm `?preview=true` vào URL thống kê đội hoặc cầu thủ để nhận bốn dòng ghi bàn cho trang Lịch thi đấu.

## Phân tích cầu thủ

FastAPI tính một lần khi khởi động. `GET /api/statistics/players/summary` trả trung bình theo nhóm, thang biểu đồ và các chỉ số còn thiếu. `GET /api/statistics/players/{player_id}` trả hồ sơ, tổng số và phân tích từng cầu thủ. Chưa nhập thống kê cầu thủ thì cả hai trả 503. Mã cầu thủ lạ trả 404.

Trung bình mỗi 90 phút bằng tổng chỉ số nhân 90 chia tổng phút của những người đã ra sân có số liệu đó. Tỷ lệ chuyền đúng tính từ tổng số đường chuyền đúng và tổng số đường chuyền. Tốc độ tối đa lấy trung bình cộng của người đá từ 180 phút.

Dưới 90 phút chỉ có hồ sơ và tổng số. Từ 90 phút có biểu đồ dùng phân vị 5 và 95 của người đá từ 180 phút. Cầu thủ ngoài sân dùng chung thang, thủ môn dùng thang riêng. Từ 180 phút có thêm thứ hạng theo tỷ lệ người có chỉ số thấp hơn trong số các cầu thủ khác cùng vị trí cũng đá đủ 180 phút.

## Đồng hồ giữ vé trên web

`npm run demo` bật đồng hồ Crow tự động với hạn giữ 5 phút kể từ lúc chọn ghế. Crow theo dõi thời gian đến từng mili giây và API trả `remaining_ms` khi tạo hoặc tra lượt đang giữ. Backend chạy quy tắc hết hạn và cấp lại trong lõi, kể cả khi trình duyệt đã đóng. Đồng hồ tiếp tục từ mốc đã lưu khi chạy lại. Snapshot cũ ghi theo phút vẫn được đọc, còn snapshot của demo mới có thêm `ticks_per_minute`. Thời gian ứng dụng tắt được xem là thời gian tạm dừng của demo.

CLI và Crow chạy riêng vẫn dùng đồng hồ điều khiển thủ công nếu chưa đặt `TICKET_CLOCK_MS`. Giá trị này bật đồng hồ tự động với độ dài từ 1.000 đến 60.000 mili giây cho mỗi phút logic. Bộ kiểm thử FE dùng 2.500 mili giây để quan sát hết hạn nhanh.

## Trợ lý tư vấn vé

FastAPI dùng hai nguồn đọc riêng. Kho tham chiếu nhỏ tra nội quy có nguồn chính thức, sơ đồ MetLife và lịch trong danh mục. Giá vé và vị trí đọc lại từ SQLite theo mỗi truy vấn, còn sức chứa đọc từ Crow. Lỗi đọc SQLite hoặc Crow được trả về rõ ràng để giao diện không hiển thị số liệu giả.

`POST /api/advisor` nhận JSON `{"question":"Tìm 2 vé dưới 100 USD"}`. Các câu thông dụng và biến thể có dấu hoặc không dấu được xử lý cục bộ. Gemini chỉ có hai function được phép là đọc gợi ý và hỏi tiêu chí. FastAPI chuẩn hóa nội dung trước khi gửi, kiểm function trả về và dựng câu trả lời từ dữ liệu đã kiểm tra. Khi thiếu cấu hình, quá hạn mức hoặc gặp lỗi, kết quả cục bộ vẫn có sẵn. Chỉ thao tác đặt vé của khách gọi API giữ ghế.

FastAPI kiểm tra phạm vi câu hỏi trước khi đọc sức chứa hoặc gọi Gemini. Câu ngoài phạm vi nhận một câu giới thiệu và gợi ý chủ đề. FAQ, tra cứu và câu hỏi cần bổ sung thông tin được xử lý tại chỗ. Gemini chỉ được gọi khi câu hỏi có ngữ cảnh vé và cần gợi ý chọn khu.

### Cấu hình Gemini và OpenRouter

Nếu mới tải repo, chạy lệnh sau từ thư mục gốc để tạo `.env` từ mẫu. Tùy chọn `-n` giữ lại `.env` nếu tệp đã có.

```bash
cp -n src/backend/.env.example src/backend/.env
```

1. Mở `src/backend/.env` và điền `GEMINI_API_KEY` để bật Gemini. Nếu môi trường cũ dùng `.local/gemini.env`, chuyển cấu hình đang dùng sang `.env` vì FastAPI chỉ đọc tệp cũ khi chưa có `.env`. Git bỏ qua tệp `.env`. [Tạo key Gemini](https://aistudio.google.com/apikey)
2. Điền `OPENROUTER_API_KEY` nếu muốn bật dịch vụ dự phòng. `OPENROUTER_MODEL=openrouter/free` dùng bộ định tuyến model miễn phí. Backend cũng chấp nhận mã model có đuôi `:free` và đặt giá tối đa về 0. [Tạo key OpenRouter](https://openrouter.ai/keys) · [OpenRouter Free](https://openrouter.ai/openrouter/free)
3. Chạy `npm run demo` từ thư mục gốc. Nếu demo đang chạy, dừng bằng **Ctrl+C** rồi chạy lại để nạp `.env`. Mở web và hỏi “Bạn gợi ý khu nào phù hợp?”. FastAPI thử OpenRouter nếu Gemini chưa cấu hình hoặc không trả được hành động hợp lệ. Khi cả hai key để trống, luồng đặt vé và tư vấn cục bộ vẫn hoạt động.

### Cấu hình khi triển khai

Đặt `GEMINI_API_KEY`, `GEMINI_MODEL`, `OPENROUTER_API_KEY` và `OPENROUTER_MODEL` trong mục Secrets hoặc Environment Variables của dịch vụ chạy FastAPI. Sau khi thêm hoặc đổi giá trị, khởi động lại hoặc redeploy backend.

Trình duyệt chỉ gửi câu hỏi đến `/api/advisor`. Nếu frontend và backend được triển khai riêng, cấu hình chuyển tiếp `/api` từ frontend đến FastAPI. Key chỉ nằm phía server. Tránh dùng tiền tố `VITE_` cho key vì các biến đó có thể đi vào JavaScript gửi đến trình duyệt.

### Phiếu hỗ trợ và giới hạn

`POST /api/support/tickets` tạo phiếu cho thanh toán, trùng ghế, đổi hoàn và đặt đoàn. SQLite chỉ lưu mã phiếu, mã phiên, loại yêu cầu, mã giao dịch nếu có và thời điểm tạo. Chưa có giao diện tổng đài hoặc kênh gửi thông báo cho nhân viên. Có thể tra các phiếu nội bộ trong bảng `support_tickets`.

FastAPI giới hạn theo IP kết nối và mã phiên trình duyệt cho chat, phiếu và các yêu cầu giữ/chờ. Gemini có giới hạn riêng 10 lượt/phút và 2 lượt đồng thời trên mỗi tiến trình. OpenRouter dự phòng giới hạn 5 lượt/phút, 1 lượt đồng thời và áp dụng thời gian chờ khi nhận HTTP 429. Triển khai nhiều worker hoặc sau reverse proxy cần bộ đếm dùng chung và xác định IP từ proxy đáng tin cậy.

Chạy `uv run --project src/backend python -m unittest discover -s tests -p 'test_*.py'` để kiểm danh mục, truy vấn trợ lý, chức năng Gemini giả lập và phiếu hỗ trợ. Chạy `npm run test:fe` để kiểm trên trình duyệt.
