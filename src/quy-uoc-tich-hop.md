# Quy ước tích hợp cho A–D

[README chính](../README.md) · [Mã dùng chung](README.md) · [Kiểm thử tích hợp](../tests/README.md)

Đây là quy ước triển khai chung. Mỗi người cài và kiểm thử phần mình trong thư mục thành viên. Người tích hợp dùng trực tiếp các mô-đun tại đó. Khi cần đổi chữ ký hàm, kiểu dữ liệu hoặc mã lỗi, cập nhật quy ước này trong cùng thay đổi và báo cho người dùng phần đó.

## Dữ liệu và nghiệp vụ chung

| Trường | Quy ước |
| --- | --- |
| `hold_id` | Số nguyên dương, cấp tăng dần từ 1 cho cả giữ trực tiếp và đăng ký chờ. Không dùng lại mã. So theo số khi trùng hạn. |
| `section_id` và `customer_id` | Chuỗi không rỗng, bỏ khoảng trắng đầu/cuối và phân biệt hoa thường. D có thể dùng hai khu `A`, `B` cho demo. |
| `current_minute`, `created_at`, `expires_at` | Phút nguyên từ 0. `created_at` ghi thời điểm tạo bản ghi. `expires_at` là `None` khi chưa từng được giữ vé. |
| `capacity` và `hold_duration` | Số nguyên dương. Cấu hình trước khi nhận lượt đầu tiên. |
| `Hold` | Bản ghi có `hold_id`, `section_id`, `customer_id`, `created_at`, `expires_at`, `status`. Các mô-đun nhận và trả bản ghi theo cùng hình dạng. |

- `WAITING` được cấp vé thành `HELD` với **cùng mã**. Một lượt `HELD` có thể chuyển sang `CONFIRMED`, `CANCELLED` hoặc `EXPIRED`. Hủy lượt `WAITING` cũng chuyển sang `CANCELLED`. Ba trạng thái kết thúc vẫn tra được bằng mã cũ. Nếu từng có hạn, giữ hạn cũ khi kết thúc.
- Một khách có tối đa một lượt `WAITING`, `HELD` hoặc `CONFIRMED` trên toàn hệ thống. Chỉ `HELD` và `CONFIRMED` chiếm vé. Mỗi khu có hàng chờ riêng và ưu tiên theo thứ tự đăng ký.
- Chỉ đăng ký chờ khi khu hết vé. Hủy lượt đang giữ hoặc hết hạn nhả đúng một vé và cấp ngay tối đa một lượt cho đầu hàng của cùng khu. Hủy lượt đang chờ chỉ gỡ khỏi hàng và giữ lịch sử.
- Đúng phút hết hạn thì không xác nhận được. Tiến giờ chỉ nhận mốc bằng hoặc lớn hơn hiện tại. Xử lý các lượt đến hạn theo cặp `(expires_at, hold_id)`. Với lượt được cấp trong lệnh tiến giờ, tính hạn từ **mốc đích**. Ví dụ tiến từ phút 0 tới 9 với thời lượng giữ 5 phút thì vé cấp lại có hạn ở phút 14.

## Giao diện để mỗi người làm riêng

Các tên dưới đây là điểm nối cần khớp. Mỗi thành viên có thể dùng dữ liệu mẫu và đối tượng giả theo giao diện này để kiểm thử phần mình.

| Người | Giao diện | Kết quả cần giữ đúng |
| --- | --- | --- |
| **A** | `HoldIndex.get(hold_id)`, `HoldIndex.put(hold)` | `get` trả `Hold\|None`. `put` thêm hoặc thay bản ghi cùng mã và trả `None`. |
| **A** | `read_snapshot(path)`, `write_snapshot(path, snapshot)` | Đọc JSON thành đối tượng dữ liệu, ghi đối tượng ra JSON. Lớp lưu trữ để lỗi đọc/ghi và JSON sai cho bộ điều phối xử lý. |
| **B** | `ExpiryIndex.add(hold_id, expires_at)`, `peek()`, `remove(hold_id)`, `pop_due(to_minute)` | `add` chỉ thêm mã chưa có trong danh sách hạn. `peek` trả cặp `(expires_at, hold_id)` hoặc `None`. `remove` trả `bool`. `pop_due` gỡ và trả danh sách mã đến hạn theo thứ tự hạn rồi mã. |
| **C** | `confirm_hold(hold, now)`, `close_hold(hold, now, status)` | Trả `Outcome[Hold]` với bản ghi mới, giữ nguyên bản ghi đầu vào. Chỉ hủy lượt `WAITING` hoặc lượt `HELD` còn hạn. Chỉ đánh dấu hết hạn cho lượt `HELD` có `expires_at <= now`. |
| **D** | `WaitQueue.add(section_id, hold_id)`, `remove(section_id, hold_id)`, `pop_next(section_id)` | `add` thêm cuối hàng. `remove` gỡ theo mã và trả `bool`. `pop_next` lấy/gỡ mã đầu hàng hoặc trả `None`. |
| **D** | Giao diện dòng lệnh | Đọc tham số, gọi API dưới đây và hiển thị kết quả; giữ quy tắc nghiệp vụ trong lõi. |

**Bộ điều phối dùng chung** là nơi cấp mã, điều khiển thứ tự cập nhật và gọi các mô-đun A–D. Khi một lượt đang giữ kết thúc, cập nhật trạng thái và tập theo dõi hạn trước khi cấp lại. Khi hủy lượt đang chờ, gọi `WaitQueue.remove` và cập nhật bản ghi. Khi cấp lại, lấy mã cũ ra khỏi hàng, cập nhật chính bản ghi đó thành `HELD` rồi đưa vào tập theo dõi hạn. Một lệnh bị từ chối giữ nguyên trạng thái.

## API mà giao diện dòng lệnh gọi

`Outcome[T]` có ba trường `ok: bool`, `code: str`, `value: T | None`. Thành công dùng `code="OK"`. Thất bại có `value=None`. `Release` có `hold` (bản ghi đã đóng), `freed_section_id: str | None` và `promoted: Hold | None`. `freed_section_id=None` khi hủy người đang chờ. Nếu có người được cấp lại thì `promoted` chứa bản ghi sau khi cấp.

| API | Kiểu trả về và hành vi |
| --- | --- |
| `configure_section(section_id, capacity)` | `Outcome[None]`. Thêm hoặc chỉnh sức chứa trước khi có lượt đầu tiên. Sau khi đã cấp mã, trả `INVALID_STATUS`. Thời lượng giữ mặc định cho CLI là 5 phút. |
| `lookup(hold_id)`, `next_expiring()` | `Hold\|None`. Hai truy vấn không làm đổi dữ liệu nghiệp vụ. |
| `create_hold(section_id, customer_id)`, `join_waitlist(section_id, customer_id)` | `Outcome[Hold]`. Tạo lượt giữ trực tiếp hoặc lượt chờ và trả mã vừa cấp. |
| `confirm(hold_id)` | `Outcome[Hold]`. Xác nhận lượt đang giữ trước hạn và gỡ khỏi tập theo dõi hạn. |
| `cancel(hold_id)` | `Outcome[Release]`. Hủy lượt đang giữ hoặc đang chờ. |
| `advance_clock(to_minute)` | `Outcome[list[Release]]`. Mỗi phần tử mô tả một lượt hết hạn và lượt cấp lại nếu có. Không có lượt đến hạn thì trả danh sách rỗng. |
| `save(path)`, `load(path)` | `Outcome[None]`. Chỉ thay trạng thái đang chạy sau khi đã đọc, kiểm tra và dựng lại chỉ mục thành công. |

Mã lỗi chung gồm `INVALID_INPUT` (sai kiểu hoặc ngoài miền giá trị), `UNKNOWN_SECTION`, `HOLD_NOT_FOUND`, `CUSTOMER_ACTIVE`, `SECTION_FULL`, `SECTION_HAS_SPACE`, `INVALID_STATUS`, `HOLD_EXPIRED`, `CLOCK_BACKWARD`, `IO_ERROR` (lỗi đọc/ghi) và `INVALID_SNAPSHOT` (JSON sai hoặc trạng thái không hợp lệ). Kiểm tra tham số trước khi tra bản ghi. Với lệnh theo khu và khách, kiểm tra khu, rồi khách đang có lượt, rồi sức chứa. Xác nhận lượt đã hết hạn trả `HOLD_EXPIRED`. Trạng thái khác không hợp lệ trả `INVALID_STATUS`.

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

## Kiểm tra khi ghép

1. Nối tra mã và theo dõi hạn trước. Kiểm tra mã không tồn tại, heap rỗng và thứ tự mã số khi trùng hạn.
2. Ghép hủy, hết hạn và cấp lại. Với JSON mẫu, `cancel(1)` phải trả khu `A` vừa nhả và bản ghi số 2 đã được cấp lại. Chạy lại từ mẫu ban đầu, `cancel(2)` phải trả `freed_section_id=None` và `promoted=None`. Chạy lại từ mẫu ban đầu rồi tiến tới phút 9, bản ghi số 2 phải có hạn ở phút 14.
3. Kiểm tra hai khu cùng hết hạn, hủy lặp, xác nhận đúng hạn và lưu rồi nạp lại. Mỗi người gửi đường dẫn mã, lệnh chạy test và một ví dụ đầu vào/kết quả để người tích hợp đối chiếu.

**Đồng bộ báo cáo.** Quy ước này giữ hành vi hủy lượt chờ và giữ nguyên mã khi cấp lại như báo cáo Word. Phần triển khai dùng JSON và hạn tính từ mốc đích như kế hoạch kỹ thuật. Ghi hai điểm này vào lần cập nhật báo cáo Word tiếp theo.
