# So sánh hai cách xử lý lượt đã hủy

[Thư mục C](../README.md) · [Trang chính](../../README.md) · [Tiến độ](../../docs/ke-hoach-trien-khai-chi-tiet.md#tiến-độ-bàn-giao)

C phụ trách, B phối hợp triển khai và duyệt. Lưu kịch bản hủy theo lô, mã đo, kết quả và phần giải thích đánh đổi tại đây.

1. Thống nhất với [B](../../Khoa/src/backend/theo_doi_han/README.md) hai cách đo là gỡ ngay khỏi heap và dọn mục cũ khi truy vấn. Dùng cùng tập lượt giữ hợp lệ và cùng chuỗi hủy.
2. So kết quả trước khi đo. Ghi thời gian truy vấn đầu tiên sau đợt hủy và số mục cũ được dọn, rồi giải thích khi nào mỗi cách phù hợp.

Dùng [dữ liệu và quy trình đo chung](../../benchmarks/README.md). Giữ kết quả đối chứng ở đây để dẫn vào [báo cáo nhóm](../../docs/README.md).
