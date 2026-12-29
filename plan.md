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
| 6. Làm đẹp giao diện | Một phong cách thống nhất, sơ đồ lên màn hình đầu, vé trông như vé thật | UI-1 đến UI-7 | Đợt 4 |
| 7. Phân tích cầu thủ | Khung trung bình giải, thẻ di chuột, mạng nhện từng cầu thủ | PA-1 đến PA-7 (xong) | Đợt 6 |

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

**Đã bỏ (29/12/2026):** đồ án chỉ bán vé trận chung kết, nên không làm việc này.

Trận 104 và sân MetLife đang viết cứng ở `catalog.py`, `advisor_data.py`, `world-cup.ts`, `App.tsx` và `TournamentSchedule.tsx`. Muốn bán nhiều trận cần:

- Thêm cờ mở bán theo trận trong danh mục thay cho hằng số `FINAL`.
- Dùng mã khu có kèm trận, ví dụ `104:101-22`.
- Đổi luật "mỗi khách một lượt" từ toàn hệ thống sang từng trận.

Luật cuối nằm trong yêu cầu đồ án, nên cả nhóm phải duyệt trước.

### Chưa làm

- **Đổi cách lưu JSON.** Mỗi lần ghi mất khoảng 15 ms ở 10.000 lượt và 165 ms ở 100.000 lượt, đủ cho demo.
- **Đăng nhập, thanh toán, chạy nhiều máy chủ.** Ngoài phạm vi đồ án.
- **Chuyển vé sang SQLite.** Đề yêu cầu truy vấn chạy trên cấu trúc trong bộ nhớ.

## Đợt 6 · Làm đẹp giao diện

Trạng thái: **đã làm xong ngày 28/12/2026, lên `main` ngày 29/12/2026**. Lập sau khi chụp 10 trang ở 1440×900 và 390×844.

### Vì sao đang xấu

| Vấn đề | Bằng chứng |
| --- | --- |
| Chữ thiếu cá tính | Web chạy Arial. Font Be Vietnam Pro có trong `package.json` nhưng chưa được nạp |
| Không có thang cỡ | Các file CSS có 27 giá trị cỡ chữ, 26 giá trị bo góc và 79 mã màu. Nút "Đặt vé" vuông, nút "Tra mã" tròn, đều là nút chính |
| Mọi thứ giống nhau | Trang nào cũng là thẻ trắng bo 20 px xếp chồng, không có điểm nhìn chính |
| Thanh bên lạc tông | Nền chuyển xanh, vàng, xám kèm bóng, trong khi phần còn lại phẳng |
| Nội dung chính bị đẩy xuống | Ở trang Đặt vé, sơ đồ bắt đầu từ 550 px trên màn hình cao 900 px |
| Lặp | "Chào Khoa" rồi đến tên trang. Bốn đường vào Tra mã vé. Chi tiết vé ghi khu, hàng, ghế hai lần |
| Vé không giống vé | Vé đang giữ là một bảng chữ, kèm ảnh huấn luyện viên không liên quan |
| Chữ cam khó đọc | Liên kết cam trên nền trắng có tương phản 2,71, mức cần là 4,5 |

### Hướng thiết kế

**Ý tưởng chính: tấm vé.** Lượt giữ hiện như một tấm vé thật, có cuống xé, số khu, hàng, ghế lớn và đồng hồ. Đây là điểm nhấn duy nhất. Mọi thứ quanh nó phẳng, ít màu, ít khung.

| Biến | Sáng | Tối | Dùng cho |
| --- | --- | --- | --- |
| Cam | `#F77A0B` | `#F77A0B` | Nút chính (chữ màu mực), khu còn vé, cuống vé |
| Cam chữ | `#B74C08` | `#FF9A45` | Mọi liên kết và chữ nhấn. Bỏ liên kết xanh đang dùng lẫn với cam |
| Xanh sân | `#0F3D2E` | `#0F3D2E` | Dải trận đấu, nơi duy nhất có nền đậm |
| Mực | `#1B2430` | `#E8EDF2` | Chữ chính |
| Chữ phụ | `#5B6773` | `#A3B0BD` | Tầng, giờ, ghi chú |
| Nền trang | `#F3F5F7` | `#12181F` | Tách khung trắng khỏi nền mà không cần bóng |
| Nền khung | `#FFFFFF` | `#1A222C` | Vé, danh sách, sơ đồ |
| Đường kẻ | `#D9DFE6` | `#2E3945` | Phân cách 1 px |
| Xanh chọn | `#075985` | `#5BB8E8` | Chỉ cho khu đang chọn trên sơ đồ |

- **Chữ:** một họ Be Vietnam Pro, năm cỡ 13, 15, 18, 24 và 40 px. Cỡ 40 chỉ dành cho số khu trên vé và đồng hồ.
- **Bo góc:** nút và ô nhập 8 px, khung nội dung 12 px, nhãn trạng thái bo tròn. Bỏ các kiểu còn lại.
- **Phân nhóm:** dùng khoảng trắng và đường kẻ 1 px. Không lồng khung trong khung.
- **Chuyển động:** chỉ hai chỗ, vé hiện ra khi giữ thành công và cuống vé tách ra khi xác nhận. Tắt khi máy bật giảm chuyển động.
- **Giao diện tối:** cùng cấu trúc, đổi giá trị biến màu, không viết CSS riêng cho từng trang.

Đã cân nhắc và bỏ: nền kem với chữ có chân, nền đen với một màu chói, và hàng thẻ số liệu lớn. Ba kiểu này phổ biến và không nói gì về việc bán vé.

### Phác thảo

Đặt vé, 1440 px:

```
┌ Đặt vé ─────────────────────────────── [Tìm…]  chuông  Khoa ┐
│ ▓ Tây Ban Nha – Argentina   02:00, 20/07, MetLife   27/30 vé ▓ │  xanh sân, 72 px
│  ✓ Chọn trận ── 2 Chọn vé ── 3 Xác nhận ── 4 Hoàn tất        │
├────────────────────────────────────────┬────────────────────┤
│                                        │ [Còn vé]  Giá thấp │
│            SƠ ĐỒ KHÁN ĐÀI              │ Khu 302, hàng 21   │
│        (thấy trọn khi mở trang)        │ Khu 303, hàng 17   │
│  chú giải                    [−][+][⛶] │ …                  │
└────────────────────────────────────────┴────────────────────┘
```

Tấm vé, thay cho bảng chi tiết:

```
┌──────────────────────────────┬ ─ ─ ─ ─ ─ ┐
│ Chung kết World Cup 2026     │   Mã 5     │
│ KHU     HÀNG     GHẾ         │            │
│ 212     19       15          │   04:57    │
│ Tầng 2, vé tiêu chuẩn  $118  │  Đang giữ  │
└──────────────────────────────┴ ─ ─ ─ ─ ─ ┘
[ Tiếp tục ]   Hủy lượt giữ
```

Tổng quan:

```
Vé của tôi            [tấm vé đang giữ, hoặc lời mời Đặt vé]
Tình trạng bán vé     Tầng 1 ███████░░  Tầng 2 ████░  Tầng 3 ██████
                      còn trống, đang giữ, đã xác nhận
Hàng chờ              Khu 302: 1 người │ Lượt mới nhất: mã 4, 3, 2…
```

### Việc cần làm

| Mã | Kết quả | Nơi sửa chính | Xong khi |
| --- | --- | --- | --- |
| **UI-1** Lỗi nhìn còn lại | Viền khu đang chọn không phình khi phóng to. Đang giữ thì không ghi "Hết vé". Tiêu đề không bị khung cam khi vừa mở trang. Liên kết cam đủ tương phản. Nút trợ lý không che giá trên desktop. Tên trang không bị cắt trên mobile | `StadiumSeatMap.tsx`, `App.tsx`, `styles.css` | Có ảnh trước và sau cho từng lỗi. Phím Tab vẫn thấy khung focus |
| **UI-2** Nền tảng | Nạp font, đặt năm cỡ chữ, bảng màu và ba kiểu bo góc thành biến. Một kiểu nút chính | `styles.css`, `components/ui/`, các file CSS | Không còn cỡ chữ, bo góc hay mã màu ngoài biến, trừ sơ đồ SVG |
| **UI-3** Khung trang | Thanh bên phẳng. Tên trang nằm trên thanh đầu, bỏ lời chào. Bỏ nút "Tra mã" ở đầu trang và khối "Thao tác nhanh" | `App.tsx`, `SidebarNavigation.tsx`, `ToolbarActions.tsx` | Nội dung bắt đầu trong 96 px đầu ở 1440×900 (nay là 160 px) |
| **UI-4** Tấm vé | Component `TicketStub` cho sáu trường hợp: ghế đơn, vé theo khu, đang chờ, đã xác nhận, đã hủy, hết hạn | `components/TicketStub.tsx` (mới), `HoldDetails.tsx` | Dùng chung ở Đặt vé, Tra mã vé, Tổng quan. Trạng thái có chữ, không chỉ màu |
| **UI-5** Đặt vé | Gộp dải trận và tiến trình. Đưa danh sách lên cạnh sơ đồ. Vẽ mặt sân bằng SVG thay ảnh cỏ loang | `BookingPage.tsx`, `TicketOffers.tsx`, `StadiumSeatMap.tsx` | Mở trang ở 1440×900 thấy trọn sơ đồ và ít nhất 5 dòng vé, không cần cuộn |
| **UI-6** Tổng quan, Tra mã | "Vé của tôi" lên đầu. Thanh tình trạng theo tầng thay bốn số lớn. Tra mã đặt vé cạnh sơ đồ | `OverviewPage.tsx`, `LookupPage.tsx` | Số trên thanh khớp `/api/overview`. Không cần sửa backend |
| **UI-7** Còn lại | Thẻ trận bỏ viền kép xanh. Bảng thống kê gọn cột. Cài đặt giấu phần chỉnh nền vào "Nâng cao". Mobile có thanh hành động cố định ở bước giữ vé | `TournamentSchedule.*`, `FifaStatistics.*`, `SettingsPage.*` | Đủ 10 trang ở hai cỡ màn hình, sáng và tối, không tràn ngang |

Làm theo thứ tự UI-1 đến UI-7, mỗi việc một commit để có thể hoàn tác riêng. Sau mỗi việc:

1. Chụp lại 10 trang ở hai cỡ màn hình, so với ảnh trước.
2. Tự phê bình theo skill `frontend-design`: điểm nhìn chính là gì, bỏ được chi tiết nào. Sửa xong mới commit.
3. Chạy `npm run build` và `npm run test:fe`.

**Nếu thiếu thời gian**, dừng sau UI-5. Khi đó luồng đặt vé, phần được trình diễn nhiều nhất, đã hoàn chỉnh.

**Lưu ý khi làm**
- Be Vietnam Pro không có chữ số đều chiều rộng. Đồng hồ và cột giá phải đặt mỗi chữ số trong ô cố định, nếu không sẽ giật mỗi giây.
- Nạp cả tập `latin` và `vietnamese` ở ba độ đậm 400, 600, 700. Chữ `â ê ô` nằm ở tập `latin`.
- UI-3 bỏ nút "Tra mã" nên ba chỗ trong `e2e/booking.spec.ts` đang bấm nút "Tra mã giữ vé" phải chuyển sang mục "Tra mã vé" ở thanh bên. Số ca không được giảm.
- Tấm vé ghi rõ "Mô phỏng", không có mã vạch hay QR, để không bị hiểu là vé thật.
- Không đổi API, lõi C++ hay thêm thư viện giao diện mới.
- Cập nhật quy tắc thiết kế trong `Khoa/src/frontend/AGENTS.md` cùng commit UI-2.

### Skill sử dụng

| Skill | Nguồn, lượt cài | Trạng thái | Dùng để |
| --- | --- | --- | --- |
| `find-skills` | `vercel-labs/skills` | Đã cài | Tìm và kiểm tra skill |
| `frontend-design` | `anthropics/skills`, 1,3 triệu | Đã cài | Định hướng thiết kế, tự phê bình qua ảnh chụp |
| `web-design-guidelines` | `vercel-labs/agent-skills`, 1 triệu | Đã cài | Rà khả năng tiếp cận, form và focus trước khi kết thúc đợt |
| `emil-design-eng` | `emilkowalski/skills`, 566 nghìn | Chưa cần | Hoạt ảnh, vì đợt này chỉ có hai chuyển động |
| `impeccable` | `pbakaus/impeccable`, 515 nghìn | Không cài | Kèm script và agent riêng, trùng vai trò với `frontend-design` |

Skill nằm trong `.claude/skills/`, khóa phiên bản ở `skills-lock.json`. Giữ ở máy Khoa, không commit.

### Đã chốt cho đợt này

Khoa giao quyền quyết định ngày 28/12/2026.

| Câu hỏi | Quyết định | Lý do |
| --- | --- | --- |
| Điểm nhấn | Tấm vé | Gắn thẳng với đề tài giữ vé, dùng lại được ở ba trang |
| Màu | Cam chủ đạo, thêm xanh sân cho dải trận đấu | Nền đậm ở một chỗ giúp cam nổi hơn, và gợi mặt sân |
| Lời chào, nút "Tra mã" ở đầu trang, "Thao tác nhanh" | Bỏ cả ba | Trùng với thanh bên và ô tìm kiếm, đẩy nội dung xuống |
| Chỉnh nền chuyển động | Giữ, thu vào "Nâng cao" | Không mất chức năng, Cài đặt gọn lại |
| Nút trợ lý | Đưa vào thanh đầu trên mobile, giữ góc dưới trên desktop và chừa chỗ cho danh sách | Không còn che giá vé |
| Giao diện tối | Giữ, chỉ đổi biến màu | Không phải bảo trì hai bộ CSS |
| `web-design-guidelines` | Cài ở UI-7 | Chỉ cần cho bước rà cuối |
| Commit thư mục skill | Không | Công cụ cá nhân, không thuộc sản phẩm đồ án |

### Kết quả ngày 28/12/2026

| Kiểm tra | Kết quả |
| --- | --- |
| `npm run build` | Đạt |
| `npm run test:fe` | 26/26 |
| Test Python | 25/25 |
| 10 trang ở 1440×900 và 390×844, sáng và tối | Không tràn ngang, không lỗi JavaScript |
| Đặt vé ở 1440×900 | Sơ đồ kết thúc ở 700 px, thấy 6 dòng vé |
| Phím Tab | Mọi điểm dừng trên Đặt vé, Tổng quan, Cài đặt có khung focus |
| Cỡ chữ, bo góc, màu trong CSS | Đều lấy từ biến, trừ sơ đồ SVG và mặt nạ khía vé |

Khác với đề xuất ban đầu:

- Nút trợ lý trên mobile vẫn nổi ở góc dưới, không đưa lên thanh đầu, để giữ tính năng kéo thả đang có test. Giá trong danh sách vé đã nằm bên trái và hàng nút giữ vé chừa chỗ cho nó.
- Sân trong `stadium-field.svg` là sân bóng bầu dục Mỹ nên được thay bằng sân bóng đá vẽ trong mã.
- `stadium-header.webp` và `stadium-field.svg` không còn được web dùng, file vẫn giữ.
- Ca E2E đồng hồ từng hỏng do ô chữ số làm đồng hồ bị đọc thành nhiều dòng. Đã sửa ở CSS, không sửa test.

Hai điểm còn lại theo `web-design-guidelines` đã làm ngày 29/12/2026.

### Bổ sung ngày 29/12/2026

| Việc | Kết quả |
| --- | --- |
| Khung bị giãn trên màn rộng | Mọi trang dùng chung một cột tối đa 1040 px, canh giữa |
| Hủy nhầm là mất chỗ | Nút hủy phải bấm hai lần, tự trở về sau 4 giây, nhấp đúp không tính |
| Tải lại mất bộ lọc | Bộ lọc Lịch thi đấu và tab thống kê nằm trên địa chỉ trang |
| `npm run demo` tải lại thư viện | Crow và nlohmann/json chỉ tải khi thiếu hoặc đổi phiên bản |
| Đổi cổng | `TICKETING_WEB_PORT`, `TICKETING_API_PORT`, `TICKETING_CROW_PORT` |

Mỗi đợt dự định một commit cho từng việc UI, nhưng cả đợt 6 được ghép chung vì các việc sửa cùng file.

Còn chờ người khác: Huy xem lại `snapshot.cpp` (BE-2). BE-7 đã bỏ.

Ảnh cầu thủ ở bảng thống kê đổi sang ảnh đầu và vai trong khung tròn như FIFA.com.

## Đợt 7 · Phân tích cầu thủ

Trạng thái: **đã xong ngày 29/12/2026**, xem [kết quả](#kết-quả-đợt-7).

**Mục tiêu:** trang Thống kê cầu thủ dùng được như một trang phân tích giải đấu. Bảng nằm bên trái, khung phân tích nằm bên phải.

| Thao tác | Kết quả |
| --- | --- |
| Chưa chọn ai | Khung bên phải hiện trung bình toàn giải, có biểu đồ mạng nhện |
| Di chuột vào một cầu thủ | Thẻ nhỏ hiện ảnh, thông tin và vài số cơ bản. Khung bên phải giữ nguyên |
| Bấm vào cầu thủ | Khung bên phải đổi thành phân tích của người đó, mạng nhện vẽ chồng lên đường trung bình |
| Bấm lại, nhấn Esc hoặc nút "Về trung bình giải" | Khung trở về trung bình toàn giải |

### Dữ liệu đã kiểm

Nguồn là FIFA Data Hub, đã nằm trong SQLite. Đối chiếu ngày 29/12/2026:

| Kiểm tra | Kết quả |
| --- | --- |
| Số liệu trong SQLite so với FIFA hiện tại | Trùng hoàn toàn |
| Tổng cầu thủ so với tổng 48 đội | Khớp ở cú sút, xG, kiến tạo, chuyền, áp lực, thẻ, cứu thua, quãng đường |
| Bàn thắng | 294 bàn + 14 phản lưới = 308, đúng tổng của giải |
| Cầu thủ | 1.248 người, 1.039 người có ra sân, 209 người không đá phút nào |
| 11 mã FIFA không khớp đội hình | Đều 0 phút, chỉ có thẻ vàng. Không ảnh hưởng phân tích |

Những chỗ dữ liệu không dùng được:

| Trường | Vấn đề | Cách xử lý |
| --- | --- | --- |
| Số bàn thua, trận giữ sạch lưới của cầu thủ | Nguồn để trống | Không hiện. Không suy ra từ số của đội, vì 14 đội dùng hơn một thủ môn |
| `AttemptAtGoalAgainstOnTarget` | Luôn bằng 0 với cầu thủ | Không dùng |
| `GoalkeeperSavePercentage` | Là tổng tỷ lệ từng trận (Unai Simón ra 5,5), không phải phần trăm | Không dùng |
| `shotConversion`, `xgEfficiency` | Ít cú sút thì vọt lên 200% và 2.598% | Hiện số gốc "10 bàn / 41 cú sút", không xếp hạng |
| Tắc bóng, cắt bóng, phá bóng | FIFA không công bố | Ghi rõ trong khung, vì hậu vệ sẽ bị thiệt khi chỉ nhìn mạng nhện |

`TakeOnsCompleted` (rê bóng qua người) có ở nguồn nhưng chưa được lấy về. Số này hợp thực tế: dẫn đầu là Yamal 35, Mbappé 28, Messi 25, Vinícius 23, Doku 21. Cần bổ sung.

### Phương pháp tính

1. **Quy về 90 phút:** `chỉ số × 90 / số phút`. Không so tổng số, vì đội vào chung kết đá 8 trận còn đội bị loại sớm đá 3 trận.
2. **Trung bình:** cộng chỉ số của cả nhóm rồi chia cho tổng số phút của nhóm, tính trên mọi người đã ra sân. Cách này không để người đá 1 phút kéo lệch kết quả. Tỷ lệ phần trăm cũng tính từ tổng, ví dụ tổng đường chuyền đúng chia tổng đường chuyền.
3. **Nhóm để xếp hạng:** người đá từ 180 phút, gồm 523 cầu thủ ngoài sân (219 hậu vệ, 181 tiền vệ, 123 tiền đạo) và 48 thủ môn.
4. **Thang mạng nhện:** mỗi trục chạy từ mức phân vị 5 đến phân vị 95 của nhóm 180 phút, vượt thì chạm mép. Không dùng thứ hạng phần trăm cho trục, vì khi đó đường trung bình luôn là một hình đều và không nói lên gì.
5. **Thứ hạng phần trăm:** đếm số người **cùng vị trí** có chỉ số thật sự thấp hơn, chia cho số người còn lại, làm tròn xuống. Người bằng điểm không được tính là thấp hơn, để câu "Cao hơn 97% tiền đạo" luôn đúng nghĩa.
6. **Không chấm điểm tổng.** FIFA không công bố điểm này, tự đặt trọng số sẽ thành số bịa.

| Số phút | Cách hiện |
| --- | --- |
| Từ 180 | Đủ mạng nhện và thứ hạng |
| 90 đến dưới 180 (192 người) | Có mạng nhện nét đứt, ghi "Mới đá N phút, số liệu dễ dao động". Không xếp hạng |
| Dưới 90 (276 người) | Chỉ hiện tổng số, không vẽ mạng nhện |
| Chưa ra sân (209 người) | Thông tin cá nhân và dòng "Chưa ra sân ở giải này" |

### Các trục

Cầu thủ ngoài sân dùng chung tám trục, nên so được với nhau và với cả giải. Số trong ngoặc là vị trí trên thang 0–100.

| Trục (mỗi 90 phút) | Trường FIFA | Trung bình giải | Hậu vệ | Tiền vệ | Tiền đạo | Mbappé |
| --- | --- | --- | --- | --- | --- | --- |
| Bàn kỳ vọng (xG) | `XG` | 0,11 (26) | 0,04 (8) | 0,09 (22) | 0,25 (60) | 0,76 (100) |
| Góp vào pha dứt điểm | `NumberOfShotEndingSequences` | 3,46 (47) | 2,63 (32) | 3,76 (53) | 4,44 (65) | 8,53 (100) |
| Rê qua người | `TakeOnsCompleted` | 0,72 (27) | 0,37 (14) | 0,65 (25) | 1,40 (53) | 3,27 (100) |
| Nhận bóng khi bị ép | `ReceptionsUnderPressure` | 15,28 (49) | 10,80 (27) | 18,61 (65) | 18,14 (63) | 21,51 (80) |
| Chuyền đúng | `PassesCompleted` | 33,86 (47) | 40,28 (60) | 36,98 (53) | 18,73 (17) | 23,50 (27) |
| Đưa bóng xuyên tuyến | `LinebreaksAttemptedCompleted` | 8,67 (46) | 10,29 (56) | 9,72 (53) | 4,51 (20) | 9,35 (51) |
| Gây áp lực | `DefensivePressuresApplied` | 22,40 (47) | 12,37 (21) | 28,41 (63) | 30,85 (69) | 19,41 (39) |
| Buộc mất bóng | `ForcedTurnovers` | 3,55 (41) | 2,72 (28) | 4,14 (51) | 4,12 (50) | 2,10 (19) |

Kết quả thử hợp với thực tế: Haaland cao hơn 98% tiền đạo về bàn kỳ vọng nhưng thấp nhất về chuyền, Rodri cao hơn 98% tiền vệ về chuyền đúng, Yamal cao hơn 96% tiền đạo về rê bóng.

Thủ môn dùng sáu trục riêng và chỉ so với thủ môn:

| Trục | Trung bình | E. Martínez | Unai Simón |
| --- | --- | --- | --- |
| Cứu thua / 90 phút | 2,68 | 1,93 | 1,47 |
| Can thiệp trong vòng cấm / 90 phút | 16,82 | 10,69 | 12,60 |
| Can thiệp ngoài vòng cấm / 90 phút | 14,17 | 9,34 | 9,76 |
| Chuyền đúng / 90 phút | 20,22 | 18,78 | 26,56 |
| Tỷ lệ chuyền đúng | 71,04% | 72,76% | 80,57% |
| Đưa bóng xuyên tuyến / 90 phút | 6,48 | 6,36 | 6,30 |

Khung thủ môn phải có dòng: "Cứu thua ít có thể do đội ít bị sút, không có nghĩa là bắt kém." Hai thủ môn đá chung kết đều dưới trung bình ở trục này.

### Phác thảo

Chưa chọn ai, 1440 px:

```
┌ [Chiếc giày vàng] [Tấn công] … ────────────────────────────────┐
├ Tìm cầu thủ…            [Tất cả đội] ┬ Trung bình toàn giải     │
│ (ảnh) Kylian MBAPPE        10   4    │ 1.039 cầu thủ đã ra sân  │
│ (ảnh) Lionel MESSI          8   4    │ [Tất cả][Hậu vệ][Tiền vệ]│
│ (ảnh) Jude BELLINGHAM       7   1    │ [Tiền đạo][Thủ môn]      │
│ …                                    │        mạng nhện         │
│                                      │ Mỗi 90 phút: xG 0,11 …   │
│ 1–12 / 1.248            [Trang sau]  │ Bấm một cầu thủ để so    │
└──────────────────────────────────────┴──────────────────────────┘
```

Đã chọn Mbappé:

```
┌ (ảnh 72) Kylian MBAPPE                    [Về trung bình giải] ┐
│ Pháp, tiền đạo, số 10, 27 tuổi    8 trận, 770 phút             │
│ 10 bàn   4 kiến tạo   41 cú sút   6,54 xG                      │
├ So với: [Tiền đạo] [Toàn giải] ────────────────────────────────┤
│      mạng nhện: vùng cam là cầu thủ, nét đứt là trung bình     │
├ Tấn công ──────────────────────────────────────────────────────┤
│ Bàn kỳ vọng     0,76   TB 0,25   ███████████▏ cao hơn 97%      │
│ Rê qua người    3,27   TB 1,40   ██████████▏  cao hơn 92%      │
├ Chuyền bóng · Không bóng · Thể lực (cùng kiểu) ────────────────┤
│ Nguồn FIFA. So với 123 tiền đạo đá từ 180 phút.                │
└────────────────────────────────────────────────────────────────┘
```

Thẻ khi di chuột: ảnh 64 px, tên, cờ, vị trí, số áo, tuổi, số trận, số phút và ba số theo vị trí.

| Vị trí | Ba số trên thẻ |
| --- | --- |
| Tiền đạo | Bàn thắng, kiến tạo, cú sút |
| Tiền vệ | Bàn thắng, kiến tạo, tỷ lệ chuyền đúng |
| Hậu vệ | Tỷ lệ chuyền đúng, lần xuyên tuyến, lần buộc mất bóng |
| Thủ môn | Cứu thua, tỷ lệ chuyền đúng, số trận |

### Quyết định thiết kế

| Câu hỏi | Quyết định | Lý do |
| --- | --- | --- |
| Tính ở đâu | Backend, một mô-đun Python chạy lúc khởi động | Có unittest để kiểm công thức. Trình duyệt chỉ vẽ |
| Mặc định so với ai | Trung bình cùng vị trí, đổi được sang toàn giải | So hậu vệ với tiền đạo là không công bằng |
| Vẽ mạng nhện | SVG tự viết | Chỉ cần đa giác và nhãn, không đáng thêm thư viện biểu đồ |
| Thẻ di chuột | `HoverCard` của `radix-ui`, đã có trong dự án | Mở được bằng bàn phím, tự tránh mép màn hình |
| Màu | Cầu thủ dùng cam, trung bình dùng nét đứt màu chữ phụ | Theo bảng màu đợt 6. Phân biệt cả bằng kiểu nét, không chỉ bằng màu |
| Chữ | "Cao hơn 97% tiền đạo", không ghi "tốt hơn" | Chạy nhiều hay gây áp lực nhiều chưa chắc là đá hay hơn |
| Người đang chọn | Nằm trên địa chỉ: `?cauthu=389867` | Tải lại không mất, gửi được liên kết |
| Độ rộng | Giữ cột chung 1040 px: bảng khoảng 640 px, khung khoảng 380 px | Không làm khung to trở lại. Bảng nhiều cột vẫn cuộn ngang, cột tên đứng yên |
| Màn hẹp | Khung trung bình nằm trên bảng, thu gọn được. Chạm vào cầu thủ thì mở bảng trượt từ dưới | Màn cảm ứng không có di chuột. Thông tin trên thẻ đều có trong khung |
| Trang Thống kê đội tuyển | Giữ nguyên | Ngoài yêu cầu |

### Việc cần làm

| Mã | Kết quả | Nơi sửa chính | Xong khi |
| --- | --- | --- | --- |
| **PA-1** Dữ liệu | Lấy thêm `TakeOnsCompleted`. Thêm chế độ `--stats-only` để không tải lại 1.248 ảnh | `fetch_fifa_statistics.py`, `fifa_statistics.py` | Tổng rê bóng của cầu thủ là 1.748. Số liệu và ảnh cũ không đổi. Có bản sao SQLite trước khi nhập |
| **PA-2** Tính toán | Mô-đun `player_analysis.py`: quy 90 phút, trung bình, thang, thứ hạng | `src/backend/player_analysis.py` (mới), `tests/test_player_analysis.py` (mới) | Ra đúng số trong hai bảng trục ở trên. Có ca cho 0 phút, dưới 90, 90–180, bằng điểm và thiếu số liệu |
| **PA-3** API | `GET /api/statistics/players/summary` trả trung bình và thang. `GET /api/statistics/players/{id}` trả phân tích một người | `api.py`, `src/backend/README.md` | Mã lạ trả 404, chưa nhập dữ liệu trả 503, cùng định dạng lỗi chung |
| **PA-4** Khung trung bình | Bố cục hai cột, component `RadarChart`, nút chọn vị trí | `RadarChart.tsx`, `PlayerAnalysis.tsx` (mới), `FifaStatistics.tsx` | Vào trang là thấy trung bình toàn giải. Có bảng số kèm biểu đồ cho trình đọc màn hình |
| **PA-5** Thẻ di chuột | Hiện sau 200 ms, không gọi API vì số đã có trong bảng | `PlayerHoverCard.tsx` (mới) | Lướt nhanh qua bảng không nháy. Phím Tab cũng mở được |
| **PA-6** Khung cầu thủ | Bấm để đổi khung, đổi nhóm so sánh, thanh thứ hạng, địa chỉ `?cauthu=` | `PlayerAnalysis.tsx`, `FifaStatistics.tsx` | Đổi tab, lọc, sang trang vẫn giữ người đang chọn. Bấm nhanh nhiều người thì hiện đúng người bấm sau cùng |
| **PA-7** Mobile và kiểm cuối | Bảng trượt từ dưới, giao diện tối, giảm chuyển động | CSS, `e2e/booking.spec.ts` hoặc file E2E mới | Ảnh ở 1440, 1024 và 390 px, sáng và tối, không tràn ngang |

Thứ tự: PA-1 đến PA-3 trước, vì số phải đúng rồi mới vẽ.

**Ca kiểm thử chính**

- Unittest dùng số tính tay: Mbappé có 6,54 xG trong 769,8 phút nên phải ra 0,76 mỗi 90 phút.
- Tổng bàn thắng cầu thủ cộng phản lưới phải bằng 308. Nhập nhầm dữ liệu thì ca này báo lỗi.
- E2E bốn ca: khung trung bình khi mới vào, thẻ di chuột, bấm rồi tải lại vẫn đúng người, cầu thủ chưa ra sân.
- E2E hiện chạy với database tạm chưa có số liệu FIFA, nên cần một bộ mẫu nhỏ, đủ bốn vị trí và đủ bốn mức phút.

### Rủi ro của đợt này

| Rủi ro | Cách giảm |
| --- | --- |
| Người xem hiểu mạng nhện là điểm mạnh yếu tuyệt đối | Ghi rõ nhóm so sánh, số phút và phần FIFA không công bố |
| Hậu vệ cánh và trung vệ chung một nhóm, vì FIFA chỉ chia bốn vị trí | Ghi trong phần nguồn, không tự đoán vị trí chi tiết |
| Trang đang tải 7,8 MB số liệu trước khi hiện bảng | Không tăng thêm: phân tích từng người lấy qua API riêng. Giảm tải bảng là việc riêng, làm nếu thấy chậm |
| Bạn trong nhóm chưa nhập lại dữ liệu nên thiếu rê bóng | Trục thiếu số thì ẩn và báo cần nhập lại, không coi là 0 |

### Kết quả đợt 7

| Mục | Kết quả |
| --- | --- |
| Đối chiếu số liệu | 28.151 giá trị API trả về khớp với script tính độc lập từ số liệu FIFA |
| Python | 36/36, thêm 11 ca |
| Playwright | 33/33, thêm 6 ca |
| TypeScript, build | Đạt |
| CTest | Không chạy lại vì không đổi mã C++ |
| Trình duyệt | Đã xem ở 1440, 1280, 1024 và 390 px, không tràn ngang. Giao diện tối đã xem ở 1440 px |

Khác với kế hoạch ban đầu: thứ hạng phần trăm chỉ đếm người thấp hơn hẳn. Cách tính giữa hạng làm câu "Cao hơn 21%" sai với người có chỉ số bằng 0.

Sau khi lấy mã mới, mỗi máy cần chạy lại bước lấy và nhập số liệu trong [README backend](src/backend/README.md) để có chỉ số rê bóng.

## Kiểm tra chung

```sh
cmake -S . -B build -DTICKETING_BUILD_HTTP=OFF
cmake --build build
ctest --test-dir build --output-on-failure
uv run --project src/backend --locked python -m unittest discover -s tests -p 'test_*.py'
npm --prefix Khoa/src/frontend run build
npm run test:fe
```

Mốc hiện tại (29/12/2026) là CTest 7/7, Python 36/36 và Playwright 33/33. Số ca chỉ được tăng.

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
- [x] FE-4 · Lịch thi đấu và Đặt vé
- [x] FE-5 · Nền và màu
- [x] FE-6 · Danh sách vé và sơ đồ
- [x] FE-7 · Mobile, đầu trang và Tra mã vé
- [x] UI-1 · Lỗi nhìn còn lại
- [x] UI-2 · Font, cỡ chữ, màu và bo góc
- [x] UI-3 · Khung trang
- [x] UI-4 · Tấm vé
- [x] UI-5 · Đặt vé và sơ đồ
- [x] UI-6 · Tổng quan và Tra mã vé
- [x] UI-7 · Các trang còn lại và mobile
- [x] PA-1 · Bổ sung dữ liệu rê bóng
- [x] PA-2 · Công thức và kiểm thử
- [x] PA-3 · API phân tích
- [x] PA-4 · Khung trung bình giải và mạng nhện
- [x] PA-5 · Thẻ khi di chuột
- [x] PA-6 · Khung phân tích cầu thủ
- [x] PA-7 · Mobile và kiểm cuối
