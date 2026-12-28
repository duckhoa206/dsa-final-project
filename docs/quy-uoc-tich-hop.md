# Quy ước tích hợp cho A–D

[README chính](../README.md) · [Mã dùng chung](../src/backend/README.md) · [Kiểm thử tích hợp](../tests/README.md)

Lõi DSA, bộ điều phối và phần đọc/ghi JSON dùng C++17. Frontend React + Vite dùng TypeScript và CSS, gọi `/api` qua FastAPI. FastAPI chuyển tiếp tới lớp HTTP nội bộ Crow của lõi C++. Mỗi người cài và kiểm thử phần mình trong thư mục thành viên. Khi đổi chữ ký hàm, kiểu dữ liệu hoặc mã lỗi, cập nhật quy ước này và báo cho người dùng phần đó.

## Dữ liệu và nghiệp vụ chung

| Trường                                           | Quy ước                                                                                                                                                                                         |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hold_id`                                        | Số nguyên dương, cấp tăng dần từ 1 cho cả giữ trực tiếp và đăng ký chờ. Không dùng lại mã. So theo số khi trùng hạn.                                                      |
| `section_id` và `customer_id`                 | Chuỗi không rỗng, bỏ khoảng trắng đầu/cuối và phân biệt hoa thường. D có thể dùng hai khu `A`, `B` cho demo.                                                                 |
| `current_minute`, `created_at`, `expires_at` | Phút nguyên từ 0. `created_at` ghi thời điểm tạo bản ghi. `expires_at` rỗng khi chưa từng được giữ vé, biểu diễn bằng `std::optional` trong C++ và `null` trong JSON. |
| `capacity` và `hold_duration`                 | Số nguyên dương. Cấu hình trước khi nhận lượt đầu tiên.                                                                                                                             |
| `Hold`                                           | Bản ghi có `hold_id`, `section_id`, `customer_id`, `created_at`, `expires_at`, `status`. Các mô-đun nhận và trả bản ghi theo cùng hình dạng.                              |

- `WAITING` được cấp vé thành `HELD` với **cùng mã**. Một lượt `HELD` có thể chuyển sang `CONFIRMED`, `CANCELLED` hoặc `EXPIRED`. Hủy lượt `WAITING` cũng chuyển sang `CANCELLED`. Ba trạng thái kết thúc vẫn tra được bằng mã cũ. Nếu từng có hạn, giữ hạn cũ khi kết thúc.
- Một khách có tối đa một lượt `WAITING`, `HELD` hoặc `CONFIRMED` trên toàn hệ thống. Chỉ `HELD` và `CONFIRMED` chiếm vé. Mỗi khu có hàng chờ riêng và ưu tiên theo thứ tự đăng ký.
- Chỉ đăng ký chờ khi khu hết vé. Hủy lượt đang giữ hoặc hết hạn nhả đúng một vé và cấp ngay tối đa một lượt cho đầu hàng của cùng khu. Hủy lượt đang chờ chỉ gỡ khỏi hàng và giữ lịch sử.
- Đúng phút hết hạn thì không xác nhận được. Tiến giờ chỉ nhận mốc bằng hoặc lớn hơn hiện tại. Xử lý các lượt đến hạn theo cặp `(expires_at, hold_id)`. Với lượt được cấp trong lệnh tiến giờ, tính hạn từ **mốc đích**. Ví dụ tiến từ phút 0 tới 9 với thời lượng giữ 5 phút thì vé cấp lại có hạn ở phút 14.

## Giao diện để mỗi người làm riêng

Các tên dưới đây là điểm nối cần khớp. Mỗi thành viên có thể dùng dữ liệu mẫu và đối tượng giả theo giao diện này để kiểm thử phần mình.

| Người     | Giao diện                                                                                        | Kết quả cần giữ đúng                                                                                                                                                                                                            |
| ----------- | ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **A** | `HoldIndex.get(hold_id)`, `HoldIndex.put(hold)`                                               | `get` trả `std::optional<Hold>`. `put` thêm hoặc thay bản ghi cùng mã và trả `void`.                                                                                                                                  |
| **A** | `read_snapshot(path)`, `write_snapshot(path, snapshot)`                                       | Đọc JSON thành đối tượng dữ liệu, ghi đối tượng ra JSON. Lớp lưu trữ để lỗi đọc/ghi và JSON sai cho bộ điều phối xử lý.                                                                                   |
| **B** | `ExpiryIndex.add(hold_id, expires_at)`, `peek()`, `remove(hold_id)`, `pop_due(to_minute)` | `add` chỉ thêm mã chưa có trong danh sách hạn. `peek` trả cặp `(expires_at, hold_id)` hoặc giá trị rỗng. `remove` trả `bool`. `pop_due` gỡ và trả danh sách mã đến hạn theo thứ tự hạn rồi mã. |
| **C** | `confirm_hold(hold, now)`, `close_hold(hold, now, status)`                                    | Trả `Outcome<Hold>` với bản ghi mới, giữ nguyên bản ghi đầu vào. Chỉ hủy lượt `WAITING` hoặc lượt `HELD` còn hạn. Chỉ đánh dấu hết hạn cho lượt `HELD` có `expires_at <= now`.                  |
| **D** | `WaitQueue.add(section_id, hold_id)`, `remove(section_id, hold_id)`, `pop_next(section_id)` | `add` thêm cuối hàng. `remove` gỡ theo mã và trả `bool`. `pop_next` lấy/gỡ mã đầu hàng hoặc trả giá trị rỗng.                                                                                               |
| **D** | Công cụ dòng lệnh                                                                             | Đọc tham số, gọi API lõi và hiển thị kết quả để kiểm tra backend.                                                                                                                                                        |

**Bộ điều phối dùng chung** là nơi cấp mã, điều khiển thứ tự cập nhật và gọi các mô-đun A–D. Khi một lượt đang giữ kết thúc, cập nhật trạng thái và tập theo dõi hạn trước khi cấp lại. Khi hủy lượt đang chờ, gọi `WaitQueue.remove` và cập nhật bản ghi. Khi cấp lại, lấy mã cũ ra khỏi hàng, cập nhật chính bản ghi đó thành `HELD` rồi đưa vào tập theo dõi hạn. Một lệnh bị từ chối giữ nguyên trạng thái.

## API lõi C++

`Outcome<T>` có trạng thái `ok`, mã `code` và giá trị tùy chọn `value`. Thành công dùng `code="OK"`. Giá trị không có được biểu diễn bằng `std::nullopt` ở C++ và `null` ở JSON. `Release` chứa bản ghi đã đóng `hold`, mã khu vừa nhả vé `freed_section_id` và bản ghi được cấp lại `promoted` nếu có. Hủy người đang chờ có `freed_section_id` rỗng.

| API                                                                                  | Kiểu trả về và hành vi                                                                                                                                                                                        |
| ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `configure_section(section_id, capacity)`                                          | Thành công không có dữ liệu trả về. Thêm hoặc chỉnh sức chứa trước khi có lượt đầu tiên. Sau khi đã cấp mã, trả `INVALID_STATUS`. Thời lượng giữ mặc định cho demo là 5 phút. |
| `lookup(hold_id)`, `next_expiring()`                                             | `std::optional<Hold>`. Hai truy vấn không làm đổi dữ liệu nghiệp vụ.                                                                                                                                    |
| `create_hold(section_id, customer_id)`, `join_waitlist(section_id, customer_id)` | `Outcome<Hold>`. Tạo lượt giữ trực tiếp hoặc lượt chờ và trả mã vừa cấp.                                                                                                                          |
| `confirm(hold_id)`                                                                 | `Outcome<Hold>`. Xác nhận lượt đang giữ trước hạn và gỡ khỏi tập theo dõi hạn.                                                                                                                    |
| `cancel(hold_id)`                                                                  | `Outcome<Release>`. Hủy lượt đang giữ hoặc đang chờ.                                                                                                                                                     |
| `advance_clock(to_minute)`                                                         | `Outcome<std::vector<Release>>`. Mỗi phần tử mô tả một lượt hết hạn và lượt cấp lại nếu có. Không có lượt đến hạn thì trả danh sách rỗng.                                            |
| `save(path)`, `load(path)`                                                       | Kết quả thành công hoặc lỗi, không mang dữ liệu. Chỉ thay trạng thái đang chạy sau khi đã đọc, kiểm tra và dựng lại chỉ mục thành công.                                                  |

Mã lỗi chung gồm `INVALID_INPUT` (sai kiểu hoặc ngoài miền giá trị), `UNKNOWN_SECTION`, `HOLD_NOT_FOUND`, `CUSTOMER_ACTIVE`, `SECTION_FULL`, `SECTION_HAS_SPACE`, `INVALID_STATUS`, `HOLD_EXPIRED`, `CLOCK_BACKWARD`, `IO_ERROR` (lỗi đọc/ghi) và `INVALID_SNAPSHOT` (JSON sai hoặc trạng thái không hợp lệ). Kiểm tra tham số trước khi tra bản ghi. Với lệnh theo khu và khách, kiểm tra khu, rồi khách đang có lượt, rồi sức chứa. Xác nhận lượt đã hết hạn trả `HOLD_EXPIRED`. Trạng thái khác không hợp lệ trả `INVALID_STATUS`.

## Giao diện HTTP cho React

FastAPI giữ mã trạng thái và JSON từ C++. Khi lõi không phản hồi, FastAPI trả `503 BACKEND_UNAVAILABLE`. Nếu phản hồi từ lõi có kiểu nội dung khác JSON, FastAPI trả `502 BACKEND_INVALID_RESPONSE`.

Lớp HTTP chuyển yêu cầu tới bộ điều phối và trả JSON dạng `{ "ok": true, "code": "OK", "value": ... }`. Lỗi trả `ok: false`, mã nghiệp vụ trong `code` và `value: null`.

| Yêu cầu                             | Dữ liệu gửi                  | `value` khi thành công                                                                  |
| ------------------------------------- | ------------------------------- | ------------------------------------------------------------------------------------------- |
| `GET /api/sections`                 | —                              | `{ current_minute, sections }`, mỗi khu có `section_id`, `capacity`, `available`. |
| `POST /api/holds`                   | `{ section_id, customer_id }` | Bản ghi lượt giữ.                                                                       |
| `POST /api/waitlist`                | `{ section_id, customer_id }` | Bản ghi lượt chờ.                                                                       |
| `GET /api/holds/{hold_id}`          | Mã trên URL.                  | Bản ghi lượt theo mã.                                                                   |
| `POST /api/holds/{hold_id}/confirm` | Mã trên URL.                  | Bản ghi sau xác nhận.                                                                    |
| `POST /api/holds/{hold_id}/cancel`  | Mã trên URL.                  | `Release`, có thể có lượt vừa được cấp lại.                                    |
| `GET /api/next-expiring`           | —                             | Lượt đang giữ gần hết hạn nhất, hoặc `null` khi heap rỗng.                     |
| `GET /api/overview`                 | —                             | Số liệu tổng quan, xem mục dưới.                                               |
| `POST /api/clock/advance`           | `{ to_minute }` với phút nguyên không âm. | Mảng `Release` theo thứ tự hạn rồi mã, hoặc `[]` khi chưa có lượt đến hạn. |

Đọc hoặc cập nhật thành công dùng HTTP 200, tạo bản ghi dùng 201. Đầu vào sai dùng 400, khu hoặc mã không tồn tại dùng 404, xung đột sức chứa, trạng thái hay mốc lùi dùng 409, lỗi máy chủ dùng 500. Nếu hạn cấp lại từ phút yêu cầu vượt miền số nguyên, trả `400 INVALID_INPUT` và giữ nguyên trạng thái. Khi chạy với snapshot, mọi cập nhật chỉ có hiệu lực sau khi lưu thành công. Lỗi ghi trả `503 SNAPSHOT_WRITE_FAILED`.

## Mã bí mật, giới hạn và cấu hình khu

- `POST /api/holds` và `POST /api/waitlist` trả thêm `access_token` (32 ký tự hex). Đây là lần duy nhất mã này xuất hiện trong phản hồi.
- `confirm` và `cancel` gửi header `X-Hold-Token`. Thiếu hoặc sai trả `403 HOLD_FORBIDDEN`. Mã vé không tồn tại vẫn trả `404`.
- Mọi bản ghi lượt trả qua HTTP có `requires_token`. Lượt từ CLI và dữ liệu cũ không có mã bí mật (`false`) nên vẫn thao tác được.
- Snapshot lưu thêm `access_token` cho lượt có mã. Tệp cũ thiếu trường này vẫn nạp được.
- `section_id` và `customer_id` tối đa 64 byte UTF-8. Body gửi lên FastAPI tối đa 4 KB, vượt trả `413 INVALID_INPUT`.
- Đường dẫn hoặc phương thức lạ trả `404 NOT_FOUND` hoặc `405 METHOD_NOT_ALLOWED` cùng định dạng `{ok, code, value}`.
- Khi nạp snapshot, Crow chỉnh theo cấu hình khu mới: thêm khu, tăng sức chứa (cấp ngay cho người chờ), giảm trong phạm vi chỗ trống, bỏ khu chưa từng có lượt. Các thay đổi khác bị từ chối và tệp được giữ nguyên.

## Số liệu tổng quan

`GET /api/overview` chỉ đọc. `value` gồm:

| Trường | Nội dung |
| --- | --- |
| `current_minute` | Phút hiện tại của lõi. |
| `totals` | `capacity`, `available`, `held`, `confirmed`, `waiting`, `cancelled`, `expired`. |
| `sections` | Mỗi khu có `section_id`, `capacity`, `available`, `held`, `confirmed`, `waiting`. Luôn đúng `capacity = available + held + confirmed`. |
| `next_expiring` | `{ hold_id, section_id, expires_at }`, thêm `remaining_ms` khi đồng hồ tự chạy, hoặc `null`. |
| `recent` | Tối đa 8 lượt **tạo** gần nhất: `{ hold_id, section_id, status, created_at }`. |

Phản hồi không chứa mã khách và mã bí mật. Lõi đếm lại từ các bản ghi ở mỗi lần gọi (O(N)). Đo ngày 28/12/2026, bản Release, 17 khu: 10.000 lượt mất trung bình 0,8 ms, 100.000 lượt mất 12,6 ms (chậm nhất 16 ms).

## Lưu và nạp JSON

Tệp UTF-8 dùng các khóa sau. Các phần tử trong `holds` là bản ghi `Hold`. `waitlists` lưu danh sách mã chờ theo thứ tự, mỗi khu một danh sách. `sections` ánh xạ mã khu sang sức chứa. Sau khi nạp, bộ điều phối dựng bảng tra mã từ toàn bộ bản ghi, heap từ lượt `HELD`, và hàng chờ từ `waitlists`. Không lưu vùng trống hoặc vị trí trong heap vì các giá trị này được tính lại.

```json
{
  "version": 1,
  "sections": {"A": 1, "B": 1},
  "current_minute": 0,
  "hold_duration": 5,
  "next_hold_id": 3,
  "holds": [
    {"hold_id": 1, "section_id": "A", "customer_id": "an", "created_at": 0, "expires_at": 5, "status": "HELD"},
    {"hold_id": 2, "section_id": "A", "customer_id": "binh", "created_at": 0, "expires_at": null, "status": "WAITING"}
  ],
  "waitlists": {"A": [2], "B": []}
}
```

Core từ chối phiên bản lạ, mã trùng, khu không có trong cấu hình, khách có nhiều lượt hoạt động, sức chứa bị vượt, lượt đang giữ đã đến hạn và hàng chờ không khớp với bản ghi. `next_hold_id` phải lớn hơn mọi mã đã cấp.

## Đồng hồ của bản web

HTTP giữ trường phút logic như hợp đồng cũ. Khi chạy tự động, Crow dùng độ phân giải mili giây và trả thêm `remaining_ms` khi tạo hoặc tra lượt đang giữ. Snapshot của chế độ tự động có `ticks_per_minute`, mặc định là 1 khi đọc dữ liệu cũ. Chọn ghế còn trống gọi `POST /api/holds` ngay và dùng mã khách demo riêng cho lần chọn đó. Crow vẫn xử lý hủy, hết hạn, xác nhận và cấp lại theo hợp đồng chung. Trong chế độ tự động, `POST /api/clock/advance` trả `409 CLOCK_AUTOMATIC`. Chế độ điều khiển thủ công vẫn hỗ trợ CLI và kiểm thử nghiệp vụ.

## Kiểm tra khi ghép

1. Nối tra mã và theo dõi hạn trước. Kiểm tra mã không tồn tại, heap rỗng và thứ tự mã số khi trùng hạn.
2. Ghép hủy, hết hạn và cấp lại. Với JSON mẫu, `cancel(1)` phải trả khu `A` vừa nhả và bản ghi số 2 đã được cấp lại. Chạy lại từ mẫu ban đầu, `cancel(2)` phải trả `freed_section_id=null` và `promoted=null`. Chạy lại từ mẫu ban đầu rồi tiến tới phút 9, bản ghi số 2 phải có hạn ở phút 14.
3. Kiểm tra hai khu cùng hết hạn, hủy lặp, xác nhận đúng hạn và lưu rồi nạp lại. Mỗi người gửi đường dẫn mã, lệnh chạy test và một ví dụ đầu vào/kết quả để người tích hợp đối chiếu.

**Đồng bộ báo cáo.** Quy ước này giữ hành vi hủy lượt chờ và giữ nguyên mã khi cấp lại như báo cáo Word. Phần triển khai dùng JSON và hạn tính từ mốc đích như kế hoạch kỹ thuật. Ghi hai điểm này vào lần cập nhật báo cáo Word tiếp theo.
