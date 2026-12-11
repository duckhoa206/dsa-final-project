# Lộ trình đồ án đặt vé cho nhóm 4 người

**Đọc từ trên xuống theo mốc học.** Mỗi người phụ trách một chức năng và làm đủ bốn việc cho phần mình: viết code, viết test, lưu commit và giải thích cách làm trong báo cáo. [Báo cáo hiện có](docs/Nhom06_FinalProject1.docx) · [Đề đồ án chính thức](docs/Yêu%20Cầu%20Đề%20Tài%20DSA.docx)

## Chia việc cho bốn người

| Thành viên | Việc chính | Việc bàn giao cho cả nhóm |
| --- | --- | --- |
| **A · Châu Kim Huy** | **Tra mã vé.** Tìm được cả lượt đang giữ, đã xác nhận, đã hủy và đã hết hạn. | Tự cài bảng băm, phụ trách lưu/nạp trạng thái và đo tốc độ tra mã. |
| **B · Phạm Đức Khoa** | **Tìm lượt sắp hết hạn và làm frontend.** Xét cả hai khu, xử lý hai lượt cùng hạn và chạy đồng hồ giả lập. | Tự cài heap, nối xử lý hết hạn với C, đo tốc độ tìm lượt gần hạn và làm [giao diện React + Vite](Khoa/src/frontend/ke-hoach-frontend.md). |
| **C · Nguyễn Ngọc Thiện** | **Hủy lượt và quản lý số vé.** Xử lý xác nhận, hủy theo mã và nhả đúng một vé. | Phụ trách luồng nhả vé dùng chung cho hủy và hết hạn. Cùng B thử hai cách cập nhật heap, rồi giải thích kết quả. |
| **D · Nguyễn Hoàng Quân** | **Xếp chờ và cấp vé lại.** Mỗi khu có hàng riêng, người đăng ký trước được phục vụ trước. | Chuẩn bị luồng lệnh và dữ liệu demo, kiểm thử cấp lại đúng khu. |

**Ba chỗ cần ghép cùng nhau.** A và B thống nhất dữ liệu của một lượt giữ để vừa tra theo mã vừa tìm theo hạn. B và C thống nhất cách gỡ lượt đã hủy khỏi tập đang giữ nhưng vẫn tra được mã cũ. C và D dùng chung luồng **nhả vé → lấy người đầu hàng đúng khu → tạo lượt giữ mới**.

## Tiến độ bàn giao

| Việc | Người làm | Người duyệt | Vị trí chính thức | Trạng thái |
| --- | --- | --- | --- | --- |
| Tra mã, lưu/nạp và đo tra cứu | [A](Huy/README.md) | D | [Mã A](Huy/src/backend/README.md), [test A](Huy/tests/README.md), [số đo A](Huy/do-hieu-nang/README.md) | Chưa bàn giao |
| Theo dõi hạn, tiến giờ và đo tìm hạn | [B](Khoa/README.md) | A | [Mã B](Khoa/src/backend/README.md), [test B](Khoa/tests/README.md), [số đo B](Khoa/do-hieu-nang/README.md) | Chưa bàn giao |
| Giao diện đặt vé 2D/3D | [Khoa](Khoa/README.md) | A | [Frontend](Khoa/src/frontend/README.md), [kế hoạch](Khoa/src/frontend/ke-hoach-frontend.md) | Đã có khung, chưa bàn giao luồng đặt vé |
| Hủy, xác nhận, nhả vé và so sánh phương án | [C](Thiện/README.md) | B | [Mã C](Thiện/src/backend/README.md), [test C](Thiện/tests/README.md), [số đo C](Thiện/so-sanh-khi-huy/README.md) | Chưa bàn giao |
| Hàng chờ, giao diện lệnh và demo | [D](Quân/README.md) | C | [Mã D](Quân/src/backend/README.md), [test D](Quân/tests/README.md), [demo D](Quân/demo/README.md) | Chưa bàn giao |

Chuyển sang **Chờ duyệt** khi đã gửi phần tự kiểm thử. Nếu người duyệt yêu cầu sửa, đổi thành **Cần sửa**. Đánh dấu **Đã bàn giao** khi phần đã được duyệt ở vị trí chính thức của thành viên và chạy được cùng [mã dùng chung](src/backend/README.md).

## Buổi làm việc kế tiếp

- [ ] Chọn một người tổng hợp hồ sơ nộp cuối. Mỗi người commit phần mình để có lịch sử đóng góp.
- [ ] Chốt các trường dữ liệu của một lượt giữ, kiểu đầu vào và kết quả của các lệnh. Có thể dùng một ví dụ mỗi khu một vé để cả nhóm thống nhất kết quả sau từng thao tác.
- [ ] Đọc [quy ước tích hợp A–D](src/backend/quy-uoc-tich-hop.md) và chạy thử ca mẫu của phần mình. Khi cập nhật báo cáo Word, ghi lại định dạng JSON và quy tắc cấp hạn từ mốc đích.
- [ ] Mỗi người mở nhật ký debug và nhật ký AI cho phần mình để ghi lại lúc làm. Nếu dùng AI, ghi công cụ, mục đích, phần bị ảnh hưởng và cách kiểm chứng.

## Làm gì theo từng mốc

### Đến Ngày 5 · Khóa bài toán

- [ ] **Cả nhóm** kiểm tra đã hoàn tất mốc Ngày 3: lập nhóm và được giảng viên duyệt lĩnh vực đặt vé sự kiện.
- [ ] **Từng người** kiểm tra bài đọc hiểu đề của mình, tối đa một trang. Đề yêu cầu nộp bài này trước buổi thảo luận thiết kế đầu tiên.
- [ ] **Cả nhóm** đối chiếu bản yêu cầu dùng để nộp với bốn chức năng ở trên. Bản này cần nêu lĩnh vực đặt vé, xác nhận hai chức năng bắt buộc và giải thích vì sao chọn hủy lượt và xếp chờ theo khu.

### Đến Ngày 7 · Cho hai chức năng đầu chạy được

| Người | Việc cần xong |
| --- | --- |
| **A** | Tra được một mã có thật và báo đúng khi mã không tồn tại. Có khung nạp/lưu một trạng thái mẫu. |
| **B** | Tìm được lượt đang giữ gần hạn nhất trên cả hai khu. Hai lượt cùng hạn thì chọn mã nhỏ hơn. Khởi tạo frontend và dựng sơ đồ 2D với dữ liệu mẫu. |
| **C** | Chuẩn bị quy tắc tạo lượt, xác nhận và nhả vé để B có thể gọi khi tiến đồng hồ. |
| **D** | Nối lệnh tra mã và xem hạn vào giao diện dòng lệnh. Chuẩn bị dữ liệu hai khu để cả nhóm chạy chung. |

- [ ] **Mốc đạt** khi hai thao tác bắt buộc chạy được từ giao diện dòng lệnh, có khung nạp/lưu và test cơ bản cho bảng băm và heap.

### Đến Ngày 12 · Ghép thành phần mềm chạy trọn luồng

| Người | Việc cần xong |
| --- | --- |
| **A** | Ghép nạp/lưu với bản chạy chung. Sau khi nạp, mã cũ vẫn tra được, người đầu hàng chờ và lượt gần hạn nhất vẫn đúng. Chuẩn bị phép đo tra mã. |
| **B** | Ghép tiến giờ với phần nhả vé của C. Kiểm tra hai khu cùng hết hạn và lượt đã hủy không còn được trả về khi hỏi hạn gần nhất. Chuẩn bị phép đo tìm hạn và nối luồng 2D với HTTP API C++. |
| **C** | Hoàn tất xác nhận và hủy theo mã. Hủy lặp không nhả thêm vé. Xác nhận đúng lúc hết hạn bị từ chối. Cùng B chạy phương án gỡ ngay khỏi heap trước, rồi thử đối chứng trì hoãn việc dọn để so sánh. |
| **D** | Hoàn tất đăng ký chờ và cấp lại đúng người, đúng khu. Ghép công cụ chạy lệnh với lõi và chuẩn bị dữ liệu để Khoa chạy thử demo web. |

- [ ] **Cả nhóm** chạy bộ test tự động, lưu nhật ký debug và kiểm tra lịch sử commit. Nghiệm thu ít nhất hai cấu trúc tự cài có test và ba tầng tách rõ: giao diện nhận lệnh, lõi xử lý nghiệp vụ, tầng lưu trữ đọc và ghi.
- [ ] **A và B** chuẩn bị so sánh với quét tuyến tính ở **10.000 và 100.000 bản ghi giả lập**. Cả nhóm xác nhận quy mô đo với giảng viên ở mốc này.

### Ngày 13 · Nộp bản nháp báo cáo thiết kế

- [ ] **A** viết vì sao cần tra theo mã và chọn bảng băm. **B** viết vì sao cần lấy lượt gần hạn nhất và chọn heap. **C** viết đánh đổi giữa cập nhật ngay khi hủy và dọn khi truy vấn. **D** viết vì sao mỗi khu cần một hàng chờ theo thứ tự đến và cách giữ thứ tự sau khi nạp.
- [ ] **Cả nhóm** ghép vào bản báo cáo chung. Với từng yêu cầu, trình bày cách truy cập dữ liệu, bảng so sánh bảy tiêu chí và bốn câu hỏi thiết kế trước khi nêu cấu trúc đã chọn. Ghi rõ người viết, phương án bị loại, cách xử lý xung đột, điều kiện khiến lựa chọn cần đổi và sơ đồ ba tầng.

### Ngày 14–15 · Đo thật, demo và nộp

- [ ] **A và B** chạy hai phép đo chính trên cùng dữ liệu với cách quét tuyến tính. **C** chạy phép đo bổ sung sau một đợt hủy để giải thích chi phí của hai cách cập nhật heap. Lưu số liệu thô và viết vài dòng diễn giải kết quả.
- [ ] **D** điều phối demo nhóm khoảng ba phút. Kịch bản dùng hai khu mỗi khu một vé, có người chờ ở cả hai. Tra mã và xem hạn gần nhất, cho hai lượt hết hạn cùng lúc, kiểm tra mỗi khu cấp lại đúng người, rồi hủy một lượt mới để minh họa người tiếp theo nhận vé. Kết thúc với số liệu đo.
- [ ] **Mỗi người** nộp nhận xét kỹ thuật tối đa nửa trang cho một bạn theo vòng A → B → C → D → A, hoàn thiện nhật ký AI và bài phản tư, rồi gửi đánh giá đóng góp chéo theo hình thức bảo mật. Cả nhóm ghi ít nhất một lần kiểm tra một gợi ý hoặc đoạn code AI tạo, gồm lỗi hay giả định tìm thấy (hoặc lý do xác nhận không có) và những gì nhóm đã thay đổi.
- [ ] **Mỗi người** tập bảo vệ khoảng 2,5 phút để giải thích, chạy tay hoặc sửa đoạn code mình đứng tên, giải thích một đánh đổi trong thiết kế và một phần do bạn khác viết. Phần này tự trả lời, không dùng AI. Sau đó nhóm chuẩn bị cho khoảng hai phút hỏi chung.
- [ ] **Người tổng hợp** gom bài cá nhân, tài liệu yêu cầu và báo cáo thiết kế, mã nguồn và lịch sử commit, bộ test và nhật ký debug, kết quả đo, nhận xét kỹ thuật và nhật ký AI. Kèm lệnh chạy. Mở gói từ một bản sao sạch, chạy lại chương trình và test rồi nộp.

## Chi tiết để viết code và kiểm thử

<details>
<summary>Mở hướng dẫn kỹ thuật khi bắt đầu cài đặt</summary>

Dùng cấu trúc bên dưới. Bộ điều phối C++ trong `src/backend/` gọi các mô-đun của từng thành viên. React + Vite ở `Khoa/src/frontend/` gọi lớp HTTP của backend. Quy ước nằm trong [hướng dẫn đóng góp](AGENTS.md) và [đề cương báo cáo](de-cuong-bao-cao.md).

```
Huy/src/backend/tra_ma/           # Bảng băm và tra mã
Huy/src/backend/luu_nap/          # Đọc/ghi trạng thái
Khoa/src/backend/theo_doi_han/     # Heap và truy vấn hạn gần nhất
Khoa/src/backend/tien_dong_ho/     # Đồng hồ giả lập và xử lý hết hạn
Thiện/src/backend/xac_nhan_huy/     # Xác nhận và hủy lượt
Thiện/src/backend/nha_ve/          # Nhả vé và sức chứa
Quân/src/backend/hang_cho/         # Hàng chờ và cấp lại vé
Quân/src/backend/giao_dien_lenh/   # Giao diện dòng lệnh
Khoa/src/frontend/               # React + Vite, 2D và tùy chọn 3D
Huy/tests/, Khoa/tests/, Thiện/tests/, Quân/tests/  # Kiểm thử từng phần
src/backend/            # Mô hình chung, bộ điều phối và HTTP
tests/                  # Kiểm thử tích hợp và fixture chung
benchmarks/             # Bộ sinh dữ liệu và bảng tổng hợp đo
```

### 4. Thiết kế kỹ thuật

#### 4.1 Mô hình dữ liệu và bất biến

- `HoldStatus = WAITING | HELD | CONFIRMED | CANCELLED | EXPIRED`. Lượt chờ giữ nguyên mã khi được cấp vé. Lượt kết thúc vẫn tra được.
- `Hold`: `hold_id`, `section_id`, `customer_id`, `created_at`, `expires_at`, `status`.
- Khu có mã và sức chứa. Hàng chờ của mỗi khu lưu các mã lượt theo thứ tự đăng ký.
- Trạng thái mô phỏng có `current_minute`, `hold_duration` và `next_hold_id`.

Bất biến phải đúng sau **mỗi** lệnh (viết thành hàm `check_invariants()` gọi trong test):

1. `capacity = available + HELD + CONFIRMED` của từng khu; một lượt chỉ nhả chỗ đúng một lần.
2. Mỗi khách tối đa một vị trí hiện tại (chờ / giữ / đã xác nhận) trong cả hai khu.
3. Khách đang chờ không được giữ trực tiếp; yêu cầu lại sau khi kết thúc nhận mã mới.
4. Tiến giờ chỉ nhận mốc ≥ phút hiện tại.

#### 4.2 Hợp đồng API của DSA Core

Dùng chữ ký và kết quả trong [quy ước tích hợp](src/backend/quy-uoc-tich-hop.md). Mỗi thành viên dùng dữ liệu mẫu để kiểm thử trước, sau đó người tích hợp nối các mô-đun qua cùng giao diện.

#### 4.3 Cấu trúc tự cài 1 — bảng băm cho R1/MC1 (A sở hữu)

- **Dạng:** bảng băm đóng gói (chaining) trên mảng động tự quản.
- **Hàm băm:** Tự viết hàm băm cho `hold_id` dạng số nguyên; không gọi `hash()` sẵn để dễ đếm phép toán.
- **Thao tác:** `put/get/delete`, resize khi hệ số tải vượt 0.75 (nhân đôi, rehash lại toàn bộ).
- **Đo được:** số nút đã duyệt cho mỗi `get` (dùng làm "số vị trí kiểm tra" trong MC1).
- **Đặc điểm nghiệp vụ:** lưu **toàn bộ lịch sử** (kể cả `CANCELLED`/`EXPIRED`) — R1 tra được sau khi kết thúc. Bảng băm không bao giờ xóa bản ghi, chỉ ghi đè khi cập nhật trạng thái.
- **Test bắt buộc:** va chạm thật (chèn key dồn bucket), resize giữ nguyên dữ liệu, xóa rồi tra lại, đếm nút đúng kỳ vọng.

#### 4.4 Cấu trúc tự cài 2 — heap nhị phân cho R2/MC2 (B sở hữu)

- **Dạng:** heap nhị phân trên mảng, khóa so sánh là cặp `(expires_at, hold_id)`; `sift_up`/`sift_down` tự viết.
- **Kèm chỉ mục vị trí:** `hold_id → vị trí trong mảng heap`; **mỗi lần đổi chỗ hai phần tử phải cập nhật hai vị trí** — đây là bất biến trọng tâm, viết test riêng kiểm tra `index[id]` luôn khớp vị trí thật sau mỗi thao tác.
- **API tích hợp:** `ExpiryIndex.add / peek / remove / pop_due`. Gỡ theo mã có chi phí O(log H) khi tra vị trí theo thời gian kỳ vọng O(1).
- **Test bắt buộc:** bất biến heap tại mọi nút sau mỗi thao tác (property test với seed), remove phần giữa, remove rồi peek đúng đỉnh mới, hòa hạn hai khu chọn mã nhỏ hơn.

#### 4.5 Xung đột MC2 × R3 — cài cả hai phương án để so sánh

| Phương án | Cách hủy | Chi phí hủy | Chi phí MC2 | Khi nào tốt |
| --- | --- | --- | --- | --- |
| **Xóa ngay + chỉ mục vị trí** (chính) | `remove` O(log H) | O(log H) mỗi hủy | peek O(1) luôn sạch | Hủy thường xuyên |
| **Xóa lười** (so sánh) | chỉ đổi `status` bản ghi, O(1) | O(1) | peek phải dọn mục chết trên đỉnh; s mục chết đứng trước tốn O(s log M) | Hủy hiếm |

- Cùng giao diện `ExpiryIndex` để đối chiếu hai cách trên cùng chuỗi thao tác.
- Bằng chứng CLO7: đo **độ trễ lần tra hạn đầu tiên sau một đợt hủy** (chi tiết mục 6).

#### 4.6 Hàng chờ theo khu cho R4 (D sở hữu)

- Hàng chờ hỗ trợ thêm cuối, lấy đầu và gỡ lượt chờ theo mã. Báo cáo Word chọn danh sách liên kết đôi với chỉ mục nút theo mã để gỡ ở giữa.
- Chống trùng trên cả hai khu. Khi nạp lại, giữ thứ tự mã theo mảng `waitlists` trong JSON.

#### 4.7 Trạng thái, hủy, xác nhận, sức chứa (C sở hữu)

- `confirm`: chỉ khi `current_minute < expires_at`; xác nhận không đổi số chỗ đang chiếm.
- `cancel`: hủy `HELD` thì nhả một vé và xét cấp lại. Hủy `WAITING` thì gỡ khỏi hàng chờ, giữ bản ghi lịch sử và giữ nguyên sức chứa.
- Hết hạn do tiến giờ: `HELD → EXPIRED`, cùng luồng nhả chỗ.
- Hủy cùng mã hai lần, hoặc hủy rồi tiến tới hạn cũ: **không nhả thêm chỗ, không cấp thêm lượt** — test riêng.

#### 4.8 Tiến đồng hồ (C + B thống nhất)

- Nhận `to_minute ≥ current_minute`; xử lý mọi lượt `expires_at ≤ to_minute` theo thứ tự `(expires_at, hold_id)` — chính là lặp `peek/pop` trên heap.
- Sau mỗi lần nhả chỗ, cấp ngay tối đa một lượt cho đầu hàng chờ đúng khu, giữ nguyên mã và tính `expires_at = to_minute + hold_duration`.
- Đến phút đích, dừng: `current_minute = to_minute`.

#### 4.9 Tầng Persistence (A sở hữu phần tích hợp)

- **Snapshot JSON:** dùng khóa và mẫu trong [quy ước tích hợp](src/backend/quy-uoc-tich-hop.md).
- **Load:** lõi kiểm tra bản ghi rồi dựng lại bảng băm từ toàn bộ lượt, heap từ lượt `HELD` và hàng chờ theo thứ tự mảng trong JSON. Dựng lại số chỗ trống từ sức chứa và trạng thái.
- **Nghiệm thu:** save → load giữa kịch bản phải cho cùng kết quả tra mã, cùng lượt sắp hết hạn, cùng người được cấp tiếp theo.
- Lưu ý rubric: persistence **chỉ** nạp/lưu — không WHERE/ORDER BY thay cho core (không dùng SQL; JSON phẳng là đủ).

#### 4.10 Giao diện web và công cụ kiểm tra

- Web dành cho người đặt vé. Khoa làm luồng chọn khu 2D, nối với HTTP rồi thêm tùy chọn 3D. [Kế hoạch frontend](Khoa/src/frontend/ke-hoach-frontend.md)
- Lớp HTTP chỉ chuyển tham số và kết quả giữa React và lõi C++. Quy tắc giữ vé và cấp lại thuộc lõi.
- Quân duy trì công cụ dòng lệnh để kiểm tra các thao tác nội bộ như tra mã, xem hạn, tiến đồng hồ và lưu/nạp.

### 5. Kế hoạch kiểm thử

Tên tệp C++ theo mẫu `test_*.cpp`. Dùng đồng hồ giả lập và chạy đủ R1–R4. Đặt test riêng trong `Huy/tests/` đến `Quân/tests/`. Các ca lưu/nạp qua nhiều mô-đun và đối chiếu toàn hệ thống nằm trong [`tests/` dùng chung](tests/README.md).

| Tệp | Phủ tình huống |
| --- | --- |
| `test_hash_table.cpp`, `test_binary_heap.cpp`, `test_wait_queue.cpp` | Bất biến cấu trúc, va chạm, resize và gỡ giữa theo mã |
| `test_r1_lookup.cpp` | Mã đang giữ / đã xác nhận / đã hủy / đã hết hạn / mã sai |
| `test_r2_next_expiring.cpp` | Đỉnh rỗng, đỉnh hợp lệ, hòa hạn hai khu chọn mã nhỏ |
| `test_r3_cancel.cpp` | Hủy lượt giữ nhả đúng một chỗ, hủy lượt chờ không nhả vé, hủy lặp hoặc tới hạn cũ không cấp thêm |
| `test_confirm.cpp` | Xác nhận trước hạn OK, đúng hạn và sau hạn bị từ chối, chỗ giữ nguyên |
| `test_r4_waitlist.cpp` | Khu còn vé, khu hết vé, hàng rỗng, trùng đăng ký cùng khu và khác khu, FIFO đúng khu |
| `test_clock_advance.cpp` | Hai khu cùng hết hạn, nhảy nhiều mốc, tick lặp cùng mốc, lượt mới đủ thời lượng từ mốc đích |
| `test_snapshot_roundtrip.cpp` | Lưu → nạp → cùng tra cứu, cùng thứ tự chờ, cùng lượt kế tiếp |
| `test_reference_model.cpp` | **Mô hình tham chiếu quét tuyến tính**: cùng chuỗi thao tác sinh từ seed cố định, so kết quả sau **từng thao tác**; lỗi thì lưu seed + chuỗi rút gọn |
| `test_invariants.cpp` | Hai bất biến sức chứa/khách-đơn-vị sau mỗi lệnh của kịch bản dài |

### 6. Kế hoạch đo hiệu năng

Quy mô dự kiến để xác nhận với giảng viên: **10.000 và 100.000 bản ghi**, tỷ lệ `HELD` ~10% (1.000 / 10.000 lượt đang giữ), sức chứa giả lập đủ lớn để luôn nằm trong hạn mức. Dữ liệu sinh qua nhiều vòng hủy/hết hạn trên hai khu từ seed cố định.

| Phép đo | Đối chứng | Ghi lại |
| --- | --- | --- |
| MC1 tra theo mã | Quét tuyến tính cùng N bản ghi, cùng dãy mã tồn tại + mã trượt từ seed | Thời gian mỗi lô (trung vị + phân tán), số nút bảng băm đã duyệt, số vị trí quét |
| MC2 xem hạn gần nhất | Quét tuyến tính cùng H lượt đang giữ | Thời gian mỗi lô, số ứng viên xét |
| MC2 xử lý lượt đến hạn | Cùng trạng thái đầu, cùng quy tắc hết hạn + cấp lại | Thời gian cùng khối lượng, kèm H và số lượt cấp mới |
| CLO7 độ trễ sau đợt hủy | Xóa ngay vs xóa lười, cùng H cuối | Độ trễ **lần tra đầu sau đợt hủy**, số mục chết dọn, tỷ lệ mục chết |

Kiểm tra hai cách trả cùng kết quả trước khi đo. Tạo dữ liệu, khôi phục snapshot và làm nóng ngoài vùng đo. Chạy trên cùng máy theo cùng quy trình và lưu cấu hình, seed, số liệu thô, trung vị và độ phân tán. Với CLO7, dựng lại trạng thái trước mỗi mẫu để lần tra trước không dọn hộ lần sau.

</details>

## Tra mã khi điền biểu mẫu của môn

| Mã trong đề | Việc tương ứng trong kế hoạch |
| --- | --- |
| **MC1 / R1** | Tra lượt giữ theo mã. |
| **MC2 / R2** | Tìm lượt đang giữ sắp hết hạn nhất. |
| **R3 / R4** | Hủy theo mã / xếp chờ và cấp vé lại theo khu. |
| **Q1–Q4** | Bốn câu hỏi để giải thích quyết định thiết kế: có cần thứ tự, truy cập theo khóa nào và tải ra sao, trường hợp xấu thế nào, còn yếu tố thực tế nào ảnh hưởng. |
| **D1 / D2** | Bài đọc hiểu cá nhân / tài liệu yêu cầu của nhóm. |
| **D3 / D4 / D5** | Báo cáo thiết kế / mã nguồn và lịch sử commit / bộ test, nhật ký debug và bằng chứng hiệu năng. |
| **D6 / D7** | Nhận xét kỹ thuật cho một bạn / nhật ký AI và bài phản tư cá nhân. |
| **D8 / D9** | Demo và bảo vệ / gói hồ sơ nộp cuối. |
