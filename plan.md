# Kế hoạch cải thiện backend và frontend

Lập ngày 28/12/2026 từ đợt rà soát hệ thống trên commit `d3be0e4`. Khoa phụ trách. Các thay đổi chạm mô-đun của Huy cần báo Huy trước khi ghép.

**Mục tiêu:** sửa các lỗ hổng đã tái hiện, để thêm ghế, khu và màn hình mới mà không phải viết lại lõi, rồi đưa hoạt động giữ vé lên trang đầu của web.

## Tóm tắt

| Đợt | Kết quả | Việc | Phụ thuộc |
| --- | --- | --- | --- |
| 1. Sửa nền | Thêm ghế không làm hỏng dữ liệu cũ, vé có mã bí mật, đầu vào có giới hạn | BE-1 đến BE-4 | Không |
| 2. Mở rộng API | Có số liệu tổng quan, mỗi khu bán được nhiều vé | BE-5, BE-6 | Đợt 1 |
| 3. Giao diện chính | Trang Tổng quan, URL riêng cho từng trang, Vé của tôi | FE-1 đến FE-3 | BE-2, BE-5 |
| 4. Dọn giao diện | Bớt lặp, dễ đọc, dùng tốt trên mobile | FE-4 đến FE-7 | FE-1 |
| 5. Để sau | Bán vé nhiều trận | BE-7 | Cần duyệt riêng |

Mỗi việc là một commit riêng và phải qua đủ [bước kiểm tra chung](#kiểm-tra-chung).

## Đã chốt ngày 28/12/2026

| Câu hỏi | Quyết định | Làm ở |
| --- | --- | --- |
| Nền cam chuyển động | Tắt mặc định, vẫn bật lại được trong Cài đặt | FE-5 |
| Màu chủ đạo | Giữ cam, sửa `AGENTS.md` của frontend cho khớp | FE-5 |
| Trang mặc định | Tổng quan | FE-2 |
| Thêm vé để demo | Giữ 15 ghế hiện có (mỗi ghế 1 vé), thêm khu 124 với 5 vé và khu 128 với 10 vé | BE-6 |

## Đợt 1 · Sửa nền backend

### BE-1 · Lưới an toàn: test đối chiếu và CI

Làm trước để các thay đổi sau có gì bảo vệ.

- Thêm `tests/test_reference_model.cpp`: chạy chuỗi thao tác ngẫu nhiên có seed cố định trên `TicketService` và trên một mô hình quét tuyến tính đơn giản. Sau từng bước, so mã lỗi, mọi bản ghi, lượt sắp hết hạn và số chỗ trống. Khi lệch, in seed và số bước.
- Thêm test vào `CMakeLists.txt`.
- Thêm `.github/workflows/test.yml` với ba job song song: CTest (`-DTICKETING_BUILD_HTTP=OFF`), unittest Python, build frontend. E2E vẫn chạy ở máy local.

**Xong khi:** CTest tăng lên 7 ca và đạt. Cố ý sửa sai luật cấp lại thì test mới phải báo lỗi.

### BE-2 · Mã bí mật cho từng vé

**Hiện trạng:** mã vé là 1, 2, 3… nên ai đoán được cũng xác nhận hoặc hủy được vé người khác.

| Nơi sửa | Thay đổi |
| --- | --- |
| `src/backend/hold.hpp` | Thêm `access_token` vào `Hold` |
| `src/backend/ticket_service.*` | Nhận mã bí mật khi giữ hoặc xếp chờ, thêm hàm `authorize(hold_id, token)` |
| `src/backend/ticket_http.cpp` | Sinh mã ngẫu nhiên 128 bit, chỉ trả trong phản hồi tạo lượt. Xác nhận và hủy đọc header `X-Hold-Token` |
| `Huy/src/backend/luu_nap/snapshot.cpp` | Lưu và nạp trường mới. File cũ thiếu trường vẫn đọc được |
| `src/backend/api.py` | Chuyển tiếp header `X-Hold-Token` sang Crow |
| `Khoa/src/frontend/src/api/tickets.ts` | Nhận mã bí mật và gửi kèm khi xác nhận, hủy |
| `Khoa/src/frontend/src/lib/my-tickets.ts` (mới) | Lưu mã vé, mã khách và mã bí mật vào `localStorage` |
| `docs/quy-uoc-tich-hop.md` | Ghi header, trường mới và mã lỗi `403 HOLD_FORBIDDEN` |

Quy tắc:
- Thiếu hoặc sai mã trả `403 HOLD_FORBIDDEN`. Mã vé không tồn tại vẫn trả `404`.
- Tra mã vẫn công khai theo R1, nhưng không bao giờ trả mã bí mật. Phản hồi hủy cũng không được lộ mã của người vừa được cấp lại.
- Lượt cũ chưa có mã bí mật vẫn thao tác được, để dữ liệu demo hiện tại không bị kẹt.
- CLI gọi thẳng lõi nên không cần mã.
- Trang Tra mã vé chỉ hiện nút xác nhận và hủy khi trình duyệt có mã bí mật. Nếu không có, cho nhập tay.

Backend và frontend phải lên cùng một đợt, vì frontend cũ sẽ bị từ chối khi xác nhận.

**Xong khi:** có test cho đúng mã, sai mã, thiếu mã, lượt cũ, lưu rồi nạp lại, và ca phản hồi không lộ mã. E2E đặt vé và cấp lại vẫn đạt.

### BE-3 · Thêm ghế mà không mất dữ liệu cũ

**Hiện trạng:** thêm một ghế vào `demo-seats.json` khi đã có `holds.json` thì Crow báo `Invalid or incompatible snapshot` rồi thoát. Hàm `same_inventory` đòi hai danh sách khu giống hệt nhau.

Thêm `TicketService::reconcile_sections(expected)` và gọi ngay sau khi nạp, thay cho `same_inventory`:

| Khác biệt | Xử lý |
| --- | --- |
| Có khu mới | Thêm khu với đủ chỗ trống |
| Tăng sức chứa | Cộng chỗ trống, cấp ngay cho người đang chờ của khu đó |
| Giảm sức chứa | Cho phép nếu còn đủ chỗ trống, nếu không thì từ chối |
| Mất khu chưa từng có lượt | Bỏ khu |
| Mất khu đã có lượt, kể cả lượt cũ | Từ chối và in tên khu, để không mất lịch sử tra mã |

Khi từ chối, giữ nguyên file cũ. Khi thành công, ghi lại snapshot.

Danh mục SQLite cũng cần cập nhật theo: `load_catalog` chỉ nạp ghế khi chưa có database, nên ghế mới sẽ không hiện trên web. Sửa `scripts/demo.py` và `catalog.py` để đồng bộ riêng phần ghế và giá mỗi lần khởi động, không đụng dữ liệu FIFA hay phiếu hỗ trợ.

**Xong khi:** có test cho cả năm dòng trong bảng. Thêm một ghế rồi chạy `npm run demo` với dữ liệu cũ thì ghế mới hiện trên web và mã cũ vẫn tra được.

### BE-4 · Giới hạn và thống nhất lỗi đầu vào

**Hiện trạng:** mã khách dài 2 MB vẫn được nhận và làm file lưu phình lên 2 MB. Chuỗi UTF-8 sai trả `503` thay vì `400`. Đường dẫn không tồn tại trả lỗi khác định dạng chung.

- Lõi: `section_id` và `customer_id` tối đa 64 byte, vượt thì trả `INVALID_INPUT`. Không áp giới hạn khi nạp file cũ.
- Crow: chuỗi UTF-8 sai trả `400 INVALID_INPUT`.
- FastAPI: giới hạn 4 KB cho body của các route vé, dùng lại cách đọc của `bounded_json`. Vượt thì trả `413`.
- FastAPI: đường dẫn lạ trả `{ok, code, value}` như các lỗi khác.

**Xong khi:** thêm `tests/test_ticket_http.py`, chạy FastAPI với lõi giả để kiểm giới hạn body, định dạng lỗi và việc chuyển tiếp header. Giới hạn 64 byte và UTF-8 sai kiểm qua lõi hoặc Crow thật.

## Đợt 2 · Mở rộng API

### BE-5 · API tổng quan

Thêm `GET /api/overview`, chỉ đọc:

```json
{
  "current_minute": 12,
  "totals": {"capacity": 15, "available": 12, "held": 1, "confirmed": 2,
             "waiting": 1, "cancelled": 4, "expired": 3},
  "next_expiring": {"hold_id": 8, "section_id": "A", "remaining_ms": 84000},
  "sections": [{"section_id": "A", "capacity": 1, "available": 0,
                "held": 1, "confirmed": 0, "waiting": 1}],
  "recent": [{"hold_id": 9, "section_id": "A", "status": "WAITING", "created_at": 11}]
}
```

- Lượt sắp hết hạn lấy từ đỉnh heap. `recent` tra 8 mã mới nhất qua bảng băm. Không dùng SQL.
- Số đếm tính bằng cách duyệt các lượt khi có yêu cầu. Cách này O(N) nhưng tránh thêm bộ đếm phải đồng bộ. Đo ở 10.000 và 100.000 lượt; nếu mốc 100.000 vượt 50 ms thì mới chuyển sang bộ đếm cập nhật dần.
- Không trả mã khách và mã bí mật.
- `recent` là các lượt **tạo** gần đây, vì hệ thống chưa lưu thời điểm hủy hay xác nhận.

**Xong khi:** số liệu khớp mô hình tham chiếu của BE-1 trên chuỗi thao tác ngẫu nhiên, và `capacity = available + held + confirmed` ở mọi khu.

### BE-6 · Khu có nhiều vé

**Hiện trạng:** lõi hỗ trợ sức chứa bất kỳ, nhưng `configure_demo_seats` luôn đặt bằng 1. Vì vậy hàng chờ trên web thực chất là hàng chờ của từng ghế, khác mô tả "mỗi khu có sức chứa" của đồ án.

- Đọc trường `capacity` tùy chọn trong `demo-seats.json`, mặc định 1.
- `catalog.py --export-seats` phải giữ lại trường này, vì hiện nay lệnh xuất chỉ lấy các cột từ SQLite.
- Khi sức chứa lớn hơn 1, giao diện hiện "Còn 3/5 vé" và không hiện số ghế cụ thể.
- Thêm một khu thử có 5 vé.

**Xong khi:** giữ được 5 vé ở khu thử, lượt thứ 6 phải xếp chờ, hủy một lượt thì người chờ đầu tiên được cấp. Kiểm bằng test lõi và một ca E2E.

## Đợt 3 · Giao diện chính

### FE-1 · URL riêng và tách `App.tsx`

**Hiện trạng:** URL luôn là `/`, tải lại trang là quay về Lịch thi đấu. `App.tsx` dài 740 dòng và giữ gần như mọi trạng thái.

| URL | Trang |
| --- | --- |
| `/` | Tổng quan |
| `/lich-thi-dau` | Lịch thi đấu |
| `/dat-ve` | Đặt vé, mở sẵn trận chung kết |
| `/tra-ve?ma=12` | Tra mã vé |
| `/thong-ke/...` | Bảng xếp hạng và ba trang thống kê |
| `/huong-dan`, `/cai-dat` | Hướng dẫn, Cài đặt |

- Viết hook `useRoute` bằng History API, chưa cần thêm thư viện. Nút lùi, tiến của trình duyệt phải hoạt động.
- Tách thành `useInventory`, `useBooking`, `useLookup` và một component cho mỗi trang. Giữ nguyên hành vi, làm thành commit riêng trước khi đổi giao diện.
- Vào `/dat-ve` chỉ mở sơ đồ, không được tự giữ ghế.

**Xong khi:** tải lại ở mỗi URL vẫn đúng trang. E2E hiện có đạt sau khi hàm `openBooking` đổi đường vào.

### FE-2 · Trang Tổng quan

```
┌ Chung kết: Tây Ban Nha – Argentina · MetLife ──── [Đặt vé] ┐
├ Còn trống │ Đang giữ │ Đã xác nhận │ Đang chờ              ┤
├ Sắp hết hạn: mã, khu, đếm ngược ─┬ Hàng chờ theo khu       ┤
├ Vé của tôi ──────────────────────┴ Lượt tạo gần đây        ┤
└────────────────────────────────────────────────────────────┘
```

- Lấy số liệu từ `/api/overview`, làm mới mỗi 5 giây, dừng khi tab bị ẩn.
- Bốn số liệu nằm trên một dải có đường kẻ 1 px, không làm thành bốn thẻ rời.
- Đếm ngược dùng lại `HoldCountdown`. Khi về 0 thì tải lại số liệu.
- Hàng chờ chỉ liệt kê khu đang có người chờ. Bấm vào thì mở khu đó trên sơ đồ, không giữ ghế.
- Có đủ trạng thái đang tải, chưa có lượt nào và mất kết nối. Khi mất kết nối, giữ số liệu cũ và báo rõ là chưa cập nhật.
- Chế độ dữ liệu mẫu tính số liệu từ fixture và giữ nhãn **Dữ liệu mẫu**.

**Xong khi:** giữ, hủy, xếp chờ hoặc để hết hạn ở tab khác thì trang cập nhật đúng trong 5 giây.

### FE-3 · Vé của tôi

- Dùng `my-tickets.ts` từ BE-2, giữ tối đa 20 vé gần nhất. Trạng thái luôn lấy lại từ server.
- Tải lại trang khi đang giữ ghế: hiện lại vé, đồng hồ và nút xác nhận.
- Lượt chờ vẫn hiện sau khi chọn ghế khác. Hiện nay mã chờ biến mất khỏi màn hình nhưng lượt vẫn nằm trong hàng, nên ghế có thể được cấp cho người không còn theo dõi.
- Khi lượt chờ được cấp vé, hiện thông báo ở chuông và trong trang.
- Nếu dữ liệu server đã xóa làm lại, mã vé cũ có thể trùng với vé mới của người khác. So mã khách, không khớp thì bỏ khỏi danh sách.

**Xong khi:** E2E đạt cho hai ca: tải lại khi đang giữ rồi xác nhận, và xếp chờ, đổi ghế, được cấp, thấy thông báo.

## Đợt 4 · Dọn giao diện

| Mã | Vấn đề | Cách sửa |
| --- | --- | --- |
| **FE-4** Lịch thi đấu | Trận có vé nằm cuối 104 trận. Hai thẻ cùng hiện Mbappé, Messi | Ghim trận có vé lên đầu. Bỏ một trong hai thẻ trùng, chuyển phần còn lại về trang thống kê |
| **FE-4** Đặt vé | Trang bán vé chung kết lại hiện tỉ số chung kết 1–0 | Bỏ khối "Từ bán kết đến chung kết" khỏi trang Đặt vé |
| **FE-5** Nền | Nền chuyển động gây rối, trái quy tắc trong `AGENTS.md` | Mặc định nền phẳng, cập nhật quy tắc màu. Đổi khóa lưu sang `v2`, vì cài đặt cũ đã tự lưu trong trình duyệt nên đổi mặc định không có tác dụng |
| **FE-6** Danh sách vé | Cùng một ảnh, giá gần bằng nhau | Bỏ ảnh, thêm số chỗ còn lại và tầng khán đài, thêm lọc "Còn vé". Giá khác nhau theo tầng, ghi rõ là giá mô phỏng |
| **FE-6** Sơ đồ | Khu đang chọn và khu còn vé cùng màu cam | Khu đang chọn dùng viền đậm và màu khác |
| **FE-7** Mobile | Chữ trên sơ đồ quá nhỏ, nút chat che giá vé | Chỉ hiện nhãn khu có vé khi chưa phóng to. Chừa khoảng trống cho nút chat |
| **FE-7** Đầu trang | "Welcome back" bị cắt trên mobile, lạc giữa giao diện tiếng Việt | Đổi thành "Chào Khoa", trên mobile hiện tên trang |
| **FE-7** Tra mã vé | Trang gần như trống khi chưa nhập mã | Hiện các vé trong Vé của tôi để bấm chọn |

**Xong khi:** có ảnh trước và sau ở 1440×900 và 390×844, cả sáng và tối, không tràn ngang. Dùng được bằng bàn phím.

## Đợt 5 · Để sau

### BE-7 · Bán vé nhiều trận

Trận 104 và sân MetLife đang viết cứng ở `catalog.py`, `advisor_data.py`, `world-cup.ts`, `App.tsx` và `TournamentSchedule.tsx`. Muốn bán nhiều trận cần:

- Thêm cờ mở bán theo trận trong danh mục thay cho hằng số `FINAL`.
- Dùng mã khu có kèm trận, ví dụ `104:101-22`.
- Đổi luật "mỗi khách một lượt" từ toàn hệ thống sang từng trận.

Luật cuối nằm trong yêu cầu đồ án, nên cả nhóm phải duyệt trước.

### Chưa làm

- **Đổi cách lưu JSON.** Mỗi lần ghi mất khoảng 15 ms ở 10.000 lượt và 165 ms ở 100.000 lượt, đủ cho demo.
- **Đăng nhập, thanh toán, chạy nhiều máy chủ.** Ngoài phạm vi đồ án.
- **Chuyển vé sang SQLite.** Đề yêu cầu truy vấn chạy trên cấu trúc trong bộ nhớ.

## Kiểm tra chung

```sh
cmake -S . -B build -DTICKETING_BUILD_HTTP=OFF
cmake --build build
ctest --test-dir build --output-on-failure
uv run --project src/backend --locked python -m unittest discover -s tests -p 'test_*.py'
npm --prefix Khoa/src/frontend run build
npm run test:fe
```

Mốc hiện tại là CTest 6/6, Python 18/18 và Playwright 18/18. Số ca chỉ được tăng.

- Thử thủ công bằng dữ liệu riêng: `TICKETING_DATA_DIR=src/backend/.local/thu npm run demo`. Sao lưu `src/backend/.local/holds.json` trước khi chạy BE-2 và BE-3 trên dữ liệu thật.
- Thay đổi giao diện phải xem lại bằng `playwright-cli`.
- Đổi API thì sửa `docs/quy-uoc-tich-hop.md` và fixture trong cùng commit.
- File mã mới có khối `Tác giả / Id / Lần truy cập cuối / Nội dung`. Ghi phần dùng AI vào `Khoa/nhat-ky-ai.md`.
- Không dùng `git add .`, vì `bao_cao/` đang chứa báo cáo của nhóm khác và chưa được commit.

## Rủi ro

| Rủi ro | Cách giảm |
| --- | --- |
| BE-2 đổi hợp đồng API, frontend cũ không xác nhận được | Ghép backend và frontend cùng đợt |
| BE-3 làm hỏng dữ liệu đang có | Chỉ ghi file sau khi đối chiếu xong. Kiểm bằng bản sao của `holds.json` |
| Tách `App.tsx` gây lỗi ngầm | Tách trước, không đổi hành vi, chạy đủ E2E rồi mới sửa giao diện |
| Sửa phần lưu/nạp của Huy | Báo Huy trước, nhờ Huy duyệt commit đó |

## Theo dõi

- [x] BE-1 · Test đối chiếu và CI
- [x] BE-2 · Mã bí mật cho từng vé (đã push theo quyết định của Khoa; Huy cần xem lại thay đổi `snapshot.cpp`)
- [x] BE-3 · Thêm ghế mà không mất dữ liệu cũ
- [x] BE-4 · Giới hạn đầu vào
- [x] BE-5 · API tổng quan
- [x] BE-6 · Khu có nhiều vé
- [x] FE-1 · URL riêng và tách `App.tsx`
- [x] FE-2 · Trang Tổng quan
- [x] FE-3 · Vé của tôi
- [ ] FE-4 · Lịch thi đấu và Đặt vé
- [ ] FE-5 · Nền và màu
- [ ] FE-6 · Danh sách vé và sơ đồ
- [ ] FE-7 · Mobile, đầu trang và Tra mã vé
