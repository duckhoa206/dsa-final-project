# D · Xếp chờ, cấp lại vé và demo

[Trang chính](../README.md) · [Tiến độ bàn giao](../docs/ke-hoach-trien-khai-chi-tiet.md#tiến-độ-bàn-giao)

**Đọc trước khi viết mã:** [Quy ước tích hợp A–D](../docs/quy-uoc-tich-hop.md). Cài hàng chờ theo mã và dùng kết quả mẫu `Outcome` để thử giao diện lệnh.

**Phụ trách:** Nguyễn Hoàng Quân (D) · **Người duyệt:** Nguyễn Ngọc Thiện (C). Quân duy trì hàng chờ và công cụ kiểm tra backend C++, đồng thời chuẩn bị dữ liệu và kịch bản demo web.

## Bắt đầu

1. Đọc quy tắc xếp chờ theo khu trong [đề cương báo cáo](../docs/de-cuong-bao-cao.md).
2. Dùng hàng chờ mẫu của hai khu để thử thêm cuối, gỡ theo mã và lấy đầu hàng đúng khu.
3. Nối các lệnh của [giao diện dùng chung](../src/backend/README.md) với lõi xử lý. Chuẩn bị ví dụ hai khu, mỗi khu một vé.

## Thư mục theo phần việc

| Thư mục | Để gì ở đây |
| --- | --- |
| [`src/backend/hang_cho/`](src/backend/hang_cho/README.md) | Xếp chờ và cấp lại vé theo khu. |
| [`src/backend/giao_dien_lenh/`](src/backend/giao_dien_lenh/README.md) | Công cụ dòng lệnh để chạy thử lõi C++. |
| [`tests/`](tests/README.md) | Kiểm thử hàng chờ và giao diện dòng lệnh. |
| [`demo/`](demo/README.md) | Kịch bản demo, dữ liệu mẫu và kết quả mong đợi. |

## Nghiệm thu và bàn giao

- [x] Test thêm cuối, cấp ở đầu, gỡ giữa hàng và giữ đúng thứ tự khi `replace` rồi `pop`.
- [x] Khi hủy hoặc hết hạn, chỉ người đầu hàng của đúng khu nhận vé. Hàng chờ ở khu khác giữ nguyên.
- [x] Kịch bản demo hai khu nằm ở [`demo/kich-ban.txt`](demo/kich-ban.txt). CLI: `hold`, `wait`, `lookup`, `confirm`, `cancel`, `clock`, `save`/`load`.

Gửi C đường dẫn pull request hoặc commit, lệnh chạy test và kết quả. Khi ghép, chương trình chung dùng trực tiếp [`Quân/src/backend/`](src/backend/README.md). Đặt kịch bản tự động và dữ liệu mẫu dùng chung vào [`tests/`](../tests/README.md). Dùng [frontend của Khoa](../Khoa/src/frontend/README.md) khi chạy kịch bản trình bày.
