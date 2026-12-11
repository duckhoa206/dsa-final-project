# C · Hủy lượt và quản lý sức chứa

[Trang chính](../README.md) · [Tiến độ bàn giao](../ke-hoach-trien-khai-chi-tiet.md#tiến-độ-bàn-giao)

**Đọc trước khi viết mã:** [Quy ước tích hợp A–D](../src/backend/quy-uoc-tich-hop.md). Phân biệt hủy lượt giữ có nhả vé và hủy lượt chờ chỉ rời hàng.

**Phụ trách:** Nguyễn Ngọc Thiện (C) · **Người duyệt:** Phạm Đức Khoa (B). Đây là nơi C duy trì mã xác nhận, hủy và nhả vé, kiểm thử, bài đọc hiểu và phân tích chi phí khi hủy.

## Bắt đầu

1. Viết test chuyển trạng thái với bản ghi mẫu, gồm xác nhận đúng hạn, hủy lượt đang giữ và hủy lượt đang chờ.
2. Dùng tra cứu của [A](../Huy/README.md) để tìm bản ghi. Thống nhất với [B](../Khoa/README.md) lúc gỡ lượt khỏi tập đang giữ và với [D](../Quân/README.md) cách cấp lại cho người đầu hàng chờ.
3. Viết một luồng nhả vé để cả hủy và hết hạn dùng chung theo [giao diện dùng chung](../src/backend/README.md).

## Thư mục theo phần việc

| Thư mục | Để gì ở đây |
| --- | --- |
| [`src/backend/xac_nhan_huy/`](src/backend/xac_nhan_huy/README.md) | Thao tác xác nhận và hủy. |
| [`src/backend/nha_ve/`](src/backend/nha_ve/README.md) | Luồng nhả vé và cập nhật sức chứa. |
| [`tests/`](tests/README.md) | Kiểm thử trạng thái, sức chứa và mốc hết hạn. |
| [`so-sanh-khi-huy/`](so-sanh-khi-huy/README.md) | Phép đo sau một đợt hủy và phần giải thích đánh đổi. |

## Nghiệm thu và bàn giao

- [ ] Xác nhận trước hạn thành công. Xác nhận đúng hạn hoặc sau hạn bị từ chối.
- [ ] Hủy cùng một mã hai lần chỉ nhả một vé. Tiến đến hạn cũ không cấp thêm lượt. Mã cũ vẫn tra được.
- [ ] Cùng B so sánh gỡ khỏi heap ngay khi hủy với trì hoãn việc dọn đến lúc truy vấn. Viết điều kiện khiến mỗi cách phù hợp cho báo cáo.

Gửi B đường dẫn pull request hoặc commit, lệnh chạy test và kết quả. Khi ghép, luồng hết hạn của B gọi thao tác nhả vé tại [`Thiện/src/backend/`](src/backend/README.md). Kết quả đối chứng nằm trong thư mục so sánh của C để người tổng hợp báo cáo tham chiếu.
