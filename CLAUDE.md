# CLAUDE.md

Kho công khai chỉ gồm phần cần để chạy demo. Tài liệu trong `docs/` và phần lớn bộ test chỉ có trên máy của nhóm, nên các lệnh test bên dưới cần đủ những thư mục đó.

Hướng dẫn Claude Code khi làm việc trong kho mã này.

Quy ước đóng góp, phân công, Git và bàn giao nằm trong AGENTS.md:

@AGENTS.md

Trước khi sửa `src/backend/` hoặc `Khoa/src/frontend/`, đọc thêm `AGENTS.md` trong thư mục đó (bản frontend có quy tắc thiết kế bắt buộc và yêu cầu kiểm bằng `playwright-cli`). Trả lời, tài liệu, chuỗi giao diện và commit đều viết bằng tiếng Việt.

## Lệnh

Chạy từ gốc repo.

```sh
npm run setup      # Cài gói và biên dịch lõi C++, không mở dịch vụ
npm run demo       # Mở Crow, FastAPI, web và slide, liệt kê địa chỉ. Không cài, không biên dịch (sửa C++ thì chạy lại setup)
npm run app        # Mở thêm Expo cho iPhone, hiện mã QR trong terminal
npm run test:fe    # Kiểm thử Playwright trên ba tầng với dữ liệu tạm và đồng hồ tăng tốc
```

C++ (nếu `cmake`/`ctest` không có trong PATH, thêm tiền tố `uv tool run --from cmake`):

```sh
cmake -S . -B build                       # -DTICKETING_BUILD_HTTP=OFF để bỏ Crow (không cần Asio)
cmake --build build
ctest --test-dir build --output-on-failure
ctest --test-dir build -R '^direct_hold$' --output-on-failure   # một test; ctest -N để liệt kê
cmake --build build --target benchmark_lookup benchmark_expiry benchmark_cancel  # benchmark không nằm trong target mặc định
```

`ticket_http` cần Asio standalone. `npm run setup` tự tải Asio và build trong `build/local/`. Trên Windows hoặc khi thiếu trình biên dịch, Make hay Git, script biên dịch thẳng bằng Zig do uv tải, đọc danh sách file từ `CMakeLists.txt`; khi cấu hình tay mà thiếu, truyền `-DASIO_INCLUDE_DIR=...`.

Python:

```sh
uv run --project src/backend --locked python -m unittest discover -s tests -p 'test_*.py'
uv run --project src/backend --locked python -m unittest discover -s tests -p 'test_*.py' -k <tên_ca>
```

Frontend (trong `Khoa/src/frontend/`): `npm ci`, `npm run build` (gồm `typecheck`), `VITE_TICKET_MODE=mock npm run dev` để chạy bằng fixture không cần backend. Repo không cấu hình linter.

`npm run test:fe` không nhận tham số lọc. Để chạy một ca E2E, tự mở ba dịch vụ (Crow cần `TICKET_CLOCK_MS=2500` và snapshot mới), rồi trong thư mục frontend chạy `DSA_TEST_URL=<url Vite> npx playwright test -g '<tên ca>'`.

## Kiến trúc

```
React (Vite proxy /api) → FastAPI src/backend/api.py → Crow src/backend/ticket_http.cpp → TicketService
                              └─ SQLite (danh mục, thống kê FIFA, phiếu hỗ trợ)      CLI ──┘
```

**Lõi C++.** `TicketService` (`src/backend/ticket_service*.cpp`) là nơi duy nhất cấp mã và thay đổi trạng thái. Nó ghép bốn mô-đun nằm trong thư mục thành viên: `HoldIndex` (bảng băm, Huy), `ExpiryIndex` (heap, Khoa), `hold_rules` (chuyển trạng thái, Thiện), `WaitQueue` (hàng chờ, Quân); `snapshot.cpp` (Huy) đọc/ghi JSON. `CMakeLists.txt` ở gốc liệt kê từng file `.cpp`, nên file hoặc test mới phải được thêm vào đó. `Thiện/tests/test_c.cpp` không được build.

**Hai trạng thái sống ở hai nơi.** Vé, lượt giữ, hàng chờ và đồng hồ thuộc Crow (bộ nhớ + snapshot JSON). Trận, sân, giá, cầu thủ thuộc SQLite, được `catalog.py` và `fifa_statistics.py` nhập; FastAPI nạp vào bộ nhớ lúc khởi động nên phải khởi động lại sau khi nhập mới. Với vé, FastAPI chỉ chuyển tiếp nguyên mã HTTP và JSON của Crow (thêm kiểm tra đầu vào và giới hạn tần suất), không chứa nghiệp vụ. Trợ lý vé (`advisor.py`, `advisor_data.py`) chỉ đọc, xử lý cục bộ trước rồi mới gọi Gemini/OpenRouter.

**Ghi snapshot kiểu giao dịch.** Crow sao chép cả `TicketService`, áp lệnh lên bản sao, lưu tệp, rồi mới thay bản đang chạy (`mutate` và `synchronize_clock` trong `ticket_http.cpp`). Vì vậy mọi thành viên của `TicketService` phải sao chép được, và route mới đổi trạng thái nên đi qua `mutate` dưới cùng mutex.

**Đồng hồ.** CLI, test và Crow chạy riêng dùng phút logic điều khiển tay. Khi có `TICKET_CLOCK_MS` (demo và E2E), lõi đổi sang tick mili giây (`ClockResolution::millisecond`, `ticks_per_minute`), Crow tự tiến giờ, quy đổi về phút ở biên HTTP, thêm `remaining_ms`, và `POST /api/clock/advance` trả `409 CLOCK_AUTOMATIC`.

**Thêm hoặc đổi một route vé** thường chạm: `ticket_service`, `ticket_http.cpp` (gồm `error_status` cho mã lỗi mới), route chuyển tiếp trong `api.py`, `Khoa/src/frontend/src/api/tickets.ts` và `docs/quy-uoc-tich-hop.md`.

**Dữ liệu cục bộ** của demo nằm ở `src/backend/.local/` (`holds.json`, `worldcup.sqlite`). Muốn phiên sạch mà giữ dữ liệu cũ: `TICKETING_DATA_DIR=src/backend/.local/<tên> npm run demo`.

## Quy ước trong mã

File mã nguồn mở đầu bằng khối chú thích `Tác giả / Id / Lần truy cập cuối / Nội dung`; giữ và cập nhật khối này khi sửa file.
