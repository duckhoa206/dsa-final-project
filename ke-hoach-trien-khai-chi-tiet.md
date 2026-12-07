# Lộ trình đồ án đặt vé cho nhóm 4 người

**Đọc từ trên xuống theo mốc học.** Mỗi người phụ trách một chức năng và làm đủ bốn việc cho phần mình: viết code, viết test, lưu commit và giải thích cách làm trong báo cáo. Nhóm chỉ cần điền tên thật vào bảng bên dưới. [Báo cáo hiện có](docs/Nhom06_FinalProject1.docx) · [Đề đồ án chính thức](docs/Yêu%20Cầu%20Đề%20Tài%20DSA.docx)

## Chia việc cho bốn người

| Thành viên | Việc chính | Việc bàn giao cho cả nhóm |
| --- | --- | --- |
| **A · …** | **Tra mã vé.** Tìm được cả lượt đang giữ, đã xác nhận, đã hủy và đã hết hạn. | Tự cài bảng băm, phụ trách lưu/nạp trạng thái và đo tốc độ tra mã. |
| **B · …** | **Tìm lượt sắp hết hạn.** Xét cả hai khu, xử lý hai lượt cùng hạn và chạy đồng hồ giả lập. | Tự cài heap, nối xử lý hết hạn với C và đo tốc độ tìm lượt gần hạn nhất. |
| **C · …** | **Hủy lượt và quản lý số vé.** Xử lý xác nhận, hủy theo mã và nhả đúng một vé. | Phụ trách luồng nhả vé dùng chung cho hủy và hết hạn. Cùng B thử hai cách cập nhật heap, rồi giải thích kết quả. |
| **D · …** | **Xếp chờ và cấp vé lại.** Mỗi khu có hàng riêng, người đăng ký trước được phục vụ trước. | Chuẩn bị luồng lệnh và dữ liệu demo, kiểm thử cấp lại đúng khu. |

**Ba chỗ cần ghép cùng nhau.** A và B thống nhất dữ liệu của một lượt giữ để vừa tra theo mã vừa tìm theo hạn. B và C thống nhất cách gỡ lượt đã hủy khỏi tập đang giữ nhưng vẫn tra được mã cũ. C và D dùng chung luồng **nhả vé → lấy người đầu hàng đúng khu → tạo lượt giữ mới**.

## Tiến độ bàn giao

| Việc | Người làm | Người duyệt | Vị trí chính thức | Trạng thái |
| --- | --- | --- | --- | --- |
| Tra mã, lưu/nạp và đo tra cứu | [A](A/README.md) | D | [Mã A](A/src/README.md), [test A](A/tests/README.md), [số đo A](A/do-hieu-nang/README.md) | Chưa bàn giao |
| Theo dõi hạn, tiến giờ và đo tìm hạn | [B](B/README.md) | A | [Mã B](B/src/README.md), [test B](B/tests/README.md), [số đo B](B/do-hieu-nang/README.md) | Chưa bàn giao |
| Hủy, xác nhận, nhả vé và so sánh phương án | [C](C/README.md) | B | [Mã C](C/src/README.md), [test C](C/tests/README.md), [số đo C](C/so-sanh-khi-huy/README.md) | Chưa bàn giao |
| Hàng chờ, giao diện lệnh và demo | [D](D/README.md) | C | [Mã D](D/src/README.md), [test D](D/tests/README.md), [demo D](D/demo/README.md) | Chưa bàn giao |

Chuyển sang **Chờ duyệt** khi đã gửi phần tự kiểm thử. Nếu người duyệt yêu cầu sửa, đổi thành **Cần sửa**. Đánh dấu **Đã bàn giao** khi phần đã được duyệt ở vị trí chính thức của thành viên và chạy được cùng [mã dùng chung](src/README.md).

## Buổi làm việc kế tiếp

- [ ] Điền tên vào bốn vai trò và chọn một người tổng hợp hồ sơ nộp cuối. Mỗi người commit phần mình để có lịch sử đóng góp.
- [ ] Chốt các trường dữ liệu của một lượt giữ, kiểu đầu vào và kết quả của các lệnh. Có thể dùng một ví dụ mỗi khu một vé để cả nhóm thống nhất kết quả sau từng thao tác.
- [ ] Đối chiếu báo cáo Word với quy ước dự án. Báo cáo ghi CSV, còn quy ước triển khai hiện dùng JSON. Báo cáo cho phép hủy lượt đang chờ, còn đề cương chỉ mô tả hủy lượt đang giữ. Ghi rõ quyết định vào báo cáo và ca kiểm thử trước khi ghép phần lưu trữ và hủy.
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
| **B** | Tìm được lượt đang giữ gần hạn nhất trên cả hai khu. Hai lượt cùng hạn thì chọn mã nhỏ hơn. |
| **C** | Chuẩn bị quy tắc tạo lượt, xác nhận và nhả vé để B có thể gọi khi tiến đồng hồ. |
| **D** | Nối lệnh tra mã và xem hạn vào giao diện dòng lệnh. Chuẩn bị dữ liệu hai khu để cả nhóm chạy chung. |

- [ ] **Mốc đạt** khi hai thao tác bắt buộc chạy được từ giao diện dòng lệnh, có khung nạp/lưu và test cơ bản cho bảng băm và heap.

### Đến Ngày 12 · Ghép thành phần mềm chạy trọn luồng

| Người | Việc cần xong |
| --- | --- |
| **A** | Ghép nạp/lưu với bản chạy chung. Sau khi nạp, mã cũ vẫn tra được, người đầu hàng chờ và lượt gần hạn nhất vẫn đúng. Chuẩn bị phép đo tra mã. |
| **B** | Ghép tiến giờ với phần nhả vé của C. Kiểm tra hai khu cùng hết hạn và lượt đã hủy không còn được trả về khi hỏi hạn gần nhất. Chuẩn bị phép đo tìm hạn. |
| **C** | Hoàn tất xác nhận và hủy theo mã. Hủy lặp không nhả thêm vé. Xác nhận đúng lúc hết hạn bị từ chối. Cùng B chạy phương án gỡ ngay khỏi heap trước, rồi thử đối chứng trì hoãn việc dọn để so sánh. |
| **D** | Hoàn tất đăng ký chờ và cấp lại đúng người, đúng khu. Ghép các lệnh với bản chạy chung và chạy thử kịch bản demo. |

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

Dùng cấu trúc bên dưới. Phần triển khai của mỗi người được duy trì trong thư mục thành viên. Bộ điều phối trong `src/` ở gốc sẽ gọi các mô-đun tại các đường dẫn này. Nếu dùng Python theo phương án hiện tại, thống nhất lệnh chạy và kiểm thử từ gốc repo. Quy ước đóng góp nằm trong [AGENTS.md](AGENTS.md) và nghiệp vụ nằm trong [đề cương báo cáo](de-cuong-bao-cao.md).

```
A/src/tra_ma/           # Bảng băm và tra mã
A/src/luu_nap/          # Đọc/ghi trạng thái
B/src/theo_doi_han/     # Heap và truy vấn hạn gần nhất
B/src/tien_dong_ho/     # Đồng hồ giả lập và xử lý hết hạn
C/src/xac_nhan_huy/     # Xác nhận và hủy lượt
C/src/nha_ve/          # Nhả vé và sức chứa
D/src/hang_cho/         # Hàng chờ và cấp lại vé
D/src/giao_dien_lenh/   # Giao diện dòng lệnh
A/tests/, B/tests/, C/tests/, D/tests/  # Kiểm thử từng phần
src/                    # Mô hình chung và bộ điều phối
tests/                  # Kiểm thử tích hợp và fixture chung
benchmarks/             # Bộ sinh dữ liệu và bảng tổng hợp đo
```

### 4. Thiết kế kỹ thuật

#### 4.1 Mô hình dữ liệu và bất biến

- `HoldStatus = HELD | CONFIRMED | CANCELLED | EXPIRED`; ba trạng thái sau là kết thúc, bản ghi **vẫn giữ mã** để R1 tra được.
- `Hold`: `hold_id`, `section_id`, `customer_id`, `created_at`, `expires_at`, `status`.
- `Section`: `section_id`, `name`, `capacity`.
- `WaitlistEntry`: `section_id`, `customer_id`, `wait_seq` (tăng dần toàn cục).
- `SimulationState`: `current_minute`, `hold_duration`, `next_hold_id`, `next_wait_seq`.

Bất biến phải đúng sau **mỗi** lệnh (viết thành hàm `check_invariants()` gọi trong test):

1. `capacity = available + HELD + CONFIRMED` của từng khu; một lượt chỉ nhả chỗ đúng một lần.
2. Mỗi khách tối đa một vị trí hiện tại (chờ / giữ / đã xác nhận) trong cả hai khu.
3. Khách đang chờ không được giữ trực tiếp; yêu cầu lại sau khi kết thúc nhận mã mới.
4. Tiến giờ chỉ nhận mốc ≥ phút hiện tại.

#### 4.2 Hợp đồng API của DSA Core — chốt trước khi viết CLI

Mỗi hàm trả một kết quả vỏ thống nhất (thành công/lỗi, mã giữ, trạng thái, mốc hạn, lượt cấp mới nếu có) để CLI chỉ in:

```python
create_hold(section_id, customer_id)   # R4 chặn: khu hết vé → báo lỗi mời vào chờ
confirm(hold_id)                        # chỉ khi current_minute < expires_at
cancel(hold_id)                         # chỉ HELD; trả (lượt hủy, lượt cấp mới?)
lookup(hold_id)                         # R1: cả lượt đã kết thúc; None nếu mã sai
next_expiring()                         # R2: min theo (expires_at, hold_id); rỗng → None
join_waitlist(section_id, customer_id)  # R4: thêm cuối hàng của khu
advance_clock(to_minute)                # trả (lượt hết hạn, lượt cấp mới)
save(path) / load(path)
```

**Hai điểm tích hợp phải chốt sớm:**

1. **B ↔ C — tra mã khi lượt kết thúc:** điều kiện loại lượt khỏi tập đang giữ là đổi `status`, không phải xóa bản ghi. Nếu dùng xóa lười, mục chết trong heap **tuyệt đối không** được nhìn thấy là lượt đang giữ.
2. **C ↔ D — luồng nhả chỗ dùng chung** cho cả hủy và hết hạn: `nhả chỗ → lấy đầu hàng chờ của đúng khu → tạo lượt mới (hạn tính từ mốc đích)`. Mỗi chỗ nhả cấp tối đa một lượt. Tiến giờ lặp tại cùng mốc không nhả thêm.

#### 4.3 Cấu trúc tự cài 1 — bảng băm cho R1/MC1 (A sở hữu)

- **Dạng:** bảng băm đóng gói (chaining) trên mảng động tự quản.
- **Hàm băm:** FNV-1a hoặc multiplicative tự viết trên chuỗi `hold_id`; không gọi `hash()` sẵn để dễ đếm phép toán.
- **Thao tác:** `put/get/delete`, resize khi hệ số tải vượt 0.75 (nhân đôi, rehash lại toàn bộ).
- **Đo được:** số nút đã duyệt cho mỗi `get` (dùng làm "số vị trí kiểm tra" trong MC1).
- **Đặc điểm nghiệp vụ:** lưu **toàn bộ lịch sử** (kể cả `CANCELLED`/`EXPIRED`) — R1 tra được sau khi kết thúc. Bảng băm không bao giờ xóa bản ghi, chỉ ghi đè khi cập nhật trạng thái.
- **Test bắt buộc:** va chạm thật (chèn key dồn bucket), resize giữ nguyên dữ liệu, xóa rồi tra lại, đếm nút đúng kỳ vọng.

#### 4.4 Cấu trúc tự cài 2 — heap nhị phân cho R2/MC2 (B sở hữu)

- **Dạng:** heap nhị phân trên mảng, khóa so sánh là cặp `(expires_at, hold_id)`; `sift_up`/`sift_down` tự viết.
- **Kèm chỉ mục vị trí:** `hold_id → vị trí trong mảng heap`; **mỗi lần đổi chỗ hai phần tử phải cập nhật hai vị trí** — đây là bất biến trọng tâm, viết test riêng kiểm tra `index[id]` luôn khớp vị trí thật sau mỗi thao tác.
- **API:** `push / peek / pop / remove_by_id / __len__`. `remove_by_id` O(log H): tra vị trí từ chỉ mục, đổi với phần cuối, sift lại.
- **Test bắt buộc:** bất biến heap tại mọi nút sau mỗi thao tác (property test với seed), remove phần giữa, remove rồi peek đúng đỉnh mới, hòa hạn hai khu chọn mã nhỏ hơn.

#### 4.5 Xung đột MC2 × R3 — cài cả hai phương án để so sánh

| Phương án | Cách hủy | Chi phí hủy | Chi phí MC2 | Khi nào tốt |
| --- | --- | --- | --- | --- |
| **Xóa ngay + chỉ mục vị trí** (chính) | `remove_by_id` O(log H) | O(log H) mỗi hủy | peek O(1) luôn sạch | Hủy thường xuyên |
| **Xóa lười** (so sánh) | chỉ đổi `status` bản ghi, O(1) | O(1) | peek phải dọn mục chết trên đỉnh; s mục chết đứng trước tốn O(s log M) | Hủy hiếm |

- Cùng một interface `ExpiryTracker` với hai lớp cài đặt → engine chạy được với cả hai, test đối chiếu hai phương án ra **cùng kết quả** trên cùng chuỗi thao tác.
- Bằng chứng CLO7: đo **độ trễ lần tra hạn đầu tiên sau một đợt hủy** (chi tiết mục 6).

#### 4.6 Hàng chờ theo khu cho R4 (D sở hữu)

- Mặc định dùng `collections.deque` (append/popleft O(1)) và **biện minh trong D3** rằng đây không phải cấu trúc cốt lõi quyết định hiệu năng của nhóm.
- **Tùy chọn tăng điểm cứng:** tự cài mảng vòng `circular_queue.py` — khi đó phải test thứ tự qua điểm vòng và khi mảng tăng kích thước (theo [đề cương D3](de-cuong-bao-cao.md)).
- Chống trùng: khách đã có vị trí (cả hai khu) không được vào chờ; `wait_seq` đảm bảo khôi phục đúng thứ tự sau load.

#### 4.7 Trạng thái, hủy, xác nhận, sức chứa (C sở hữu)

- `confirm`: chỉ khi `current_minute < expires_at`; xác nhận không đổi số chỗ đang chiếm.
- `cancel`: chỉ `HELD → CANCELLED`; mã sai hoặc lượt kết thúc là no-op; sau nhả chỗ gọi luồng cấp lại dùng chung (4.2).
- Hết hạn do tiến giờ: `HELD → EXPIRED`, cùng luồng nhả chỗ.
- Hủy cùng mã hai lần, hoặc hủy rồi tiến tới hạn cũ: **không nhả thêm chỗ, không cấp thêm lượt** — test riêng.

#### 4.8 Tiến đồng hồ (C + B thống nhất)

- Nhận `to_minute ≥ current_minute`; xử lý mọi lượt `expires_at ≤ to_minute` theo thứ tự `(expires_at, hold_id)` — chính là lặp `peek/pop` trên heap.
- Sau mỗi lần nhả chỗ: cấp ngay tối đa một lượt mới cho đầu hàng chờ đúng khu, `expires_at = to_minute + hold_duration` (tính từ **mốc đích**, kể cả khi nhảy nhiều phút).
- Đến phút đích, dừng: `current_minute = to_minute`.

#### 4.9 Tầng Persistence (A sở hữu phần tích hợp)

- **Snapshot JSON:** `sections`, `current_minute`, `hold_duration`, danh sách holds đầy đủ (kể cả kết thúc), `waitlists` theo khu kèm `wait_seq`, `next_hold_id`, `next_wait_seq`.
- **Load:** validate bản ghi (khu tồn tại, trạng thái hợp lệ, hạn nhất quán) rồi **dựng lại chỉ mục**: bảng băm từ toàn bộ holds, heap từ các lượt `HELD`, hàng chờ sắp theo `wait_seq`, `available` tính lại từ `capacity − HELD − CONFIRMED`. Không phụ thuộc thứ tự lưu.
- **Nghiệm thu:** save → load giữa kịch bản phải cho cùng kết quả tra mã, cùng lượt sắp hết hạn, cùng người được cấp tiếp theo.
- Lưu ý rubric: persistence **chỉ** nạp/lưu — không WHERE/ORDER BY thay cho core (không dùng SQL; JSON phẳng là đủ).

#### 4.10 Tầng CLI (Presentation)

- Lệnh: `config <khu> <sức chứa>`, `hold <khu> <khách>`, `wait <khu> <khách>`, `confirm <mã>`, `cancel <mã>`, `lookup <mã>`, `next`, `tick <phút>`, `save <file>`, `load <file>`.
- Chỉ parse và in; **không chứa logic cấu trúc dữ liệu** (rubric thành phần C kiểm tra kỹ điểm này).
- Chạy theo chế độ đọc lệnh từ stdin để demo và để test tích hợp cùng dùng một đường.

### 5. Kế hoạch kiểm thử

Tên tệp `test_*.py`, đủ R1–R4, dùng **đồng hồ giả lập**. Đặt test riêng trong `A/tests/` đến `D/tests/`. Ca lưu/nạp xuyên nhiều mô-đun và ca đối chiếu toàn hệ thống nằm trong [`tests/` dùng chung](tests/README.md).

| Tệp | Phủ tình huống |
| --- | --- |
| `test_hash_table.py`, `test_binary_heap.py`, `test_circular_queue.py` | Bất biến cấu trúc, va chạm, resize, remove giữa, điểm vòng |
| `test_r1_lookup.py` | Mã đang giữ / đã xác nhận / đã hủy / đã hết hạn / mã sai |
| `test_r2_next_expiring.py` | Đỉnh rỗng, đỉnh hợp lệ, hòa hạn hai khu chọn mã nhỏ |
| `test_r3_cancel.py` | Hủy đúng một chỗ; hủy lặp cùng mã không nhả thêm; hủy rồi tới hạn cũ không cấp thêm |
| `test_confirm.py` | Xác nhận trước hạn OK, đúng hạn và sau hạn bị từ chối, chỗ giữ nguyên |
| `test_r4_waitlist.py` | Khu còn vé, khu hết vé, hàng rỗng, trùng đăng ký cùng khu và khác khu, FIFO đúng khu |
| `test_clock_advance.py` | Hai khu cùng hết hạn, nhảy nhiều mốc, tick lặp cùng mốc, lượt mới đủ thời lượng từ mốc đích |
| `test_snapshot_roundtrip.py` | Lưu → nạp → cùng tra cứu, cùng thứ tự chờ, cùng lượt kế tiếp |
| `test_reference_model.py` | **Mô hình tham chiếu quét tuyến tính**: cùng chuỗi thao tác sinh từ seed cố định, so kết quả sau **từng thao tác**; lỗi thì lưu seed + chuỗi rút gọn |
| `test_invariants.py` | Hai bất biến sức chứa/khách-đơn-vị sau mỗi lệnh của kịch bản dài |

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
