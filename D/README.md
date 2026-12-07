# D · Xếp chờ, cấp lại vé và demo

[Trang chính](../README.md) · [Tiến độ bàn giao](../ke-hoach-trien-khai-chi-tiet.md#tiến-độ-bàn-giao)

**Phụ trách:** D · **Người duyệt:** C. Đây là nơi D duy trì hàng chờ, giao diện dòng lệnh, kiểm thử, bài đọc hiểu và demo.

## Bắt đầu

1. Đọc quy tắc xếp chờ theo khu trong [đề cương báo cáo](../de-cuong-bao-cao.md).
2. Thống nhất với [C](../C/README.md) cách nhận một vé vừa nhả và cấp đúng cho đầu hàng. Thống nhất với [A](../A/README.md) trường lưu thứ tự chờ để phục hồi sau khi nạp.
3. Nối các lệnh của [giao diện dùng chung](../src/README.md) với lõi xử lý. Chuẩn bị ví dụ hai khu, mỗi khu một vé.

## Thư mục theo phần việc

| Thư mục | Để gì ở đây |
| --- | --- |
| [`src/hang_cho/`](src/hang_cho/README.md) | Xếp chờ và cấp lại vé theo khu. |
| [`src/giao_dien_lenh/`](src/giao_dien_lenh/README.md) | Xử lý lệnh, ví dụ nhập và kết quả hiển thị. |
| [`tests/`](tests/README.md) | Kiểm thử hàng chờ và giao diện dòng lệnh. |
| [`demo/`](demo/README.md) | Kịch bản demo, dữ liệu mẫu và kết quả mong đợi. |

## Nghiệm thu và bàn giao

- [ ] Test thêm cuối, cấp ở đầu, từ chối khách đăng ký trùng và giữ đúng thứ tự khi lưu rồi nạp.
- [ ] Khi hủy hoặc hết hạn, chỉ người đầu hàng của đúng khu nhận vé. Hàng chờ ở khu khác giữ nguyên.
- [ ] Chạy thử demo khoảng ba phút với đủ tra mã, xem hạn gần nhất, hủy và cấp lại vé. Viết phần giải thích hàng chờ cho báo cáo.

Gửi C đường dẫn pull request hoặc commit, lệnh chạy test và kết quả. Khi ghép, chương trình chung dùng trực tiếp [`D/src/`](src/README.md). Đặt kịch bản tự động chạy qua nhiều phần và dữ liệu mẫu dùng chung vào [`tests/`](../tests/README.md). Kịch bản trình bày nằm trong thư mục demo của D.
