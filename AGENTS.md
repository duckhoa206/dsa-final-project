# Hướng dẫn đóng góp cho dự án

## Cấu trúc dự án

Đồ án nhóm DASA230179 mô phỏng việc giữ vé có thời hạn cho một trận chung kết thể thao. Mỗi khu khán đài có sức chứa và danh sách chờ riêng, phục vụ theo thứ tự đến.

Dự án đang ở giai đoạn thiết kế. Thư mục [`docs/`](docs/README.md) chứa bản Word của đề chính thức và báo cáo nhóm. Đọc [đề cương báo cáo](de-cuong-bao-cao.md) để nắm R1–R4 và [kế hoạch triển khai chi tiết](ke-hoach-trien-khai-chi-tiet.md) để biết phân công, các mốc và kế hoạch code/test/benchmark. Mỗi thành viên duy trì mã chính thức trong `src/` và test riêng trong `tests/` dưới thư mục vai trò của mình. [`src/` ở gốc](src/README.md) chứa mã thực sự dùng chung và điểm tích hợp. [`tests/` ở gốc](tests/README.md) chứa ca kiểm thử xuyên nhiều phần.

## Phát triển và chạy kiểm thử

Chạy `rg --files -g '*.md'` từ thư mục gốc để liệt kê các tài liệu Markdown. Dùng `rg --files --no-ignore docs` để xem cả các file Word trong bản làm việc. Khi có mã nguồn, ghi lại các lệnh cài đặt, chạy giao diện dòng lệnh và kiểm thử. Khi chọn pytest, chạy `python -m pytest --import-mode=importlib Huy/tests Khoa/tests Thiện/tests Quân/tests tests` từ gốc repo. Khi chọn unittest, chạy `python -m unittest discover -s <thu-muc-test>` cho từng thư mục test.

## Kiến trúc và quy ước mã nguồn

Tầng giao diện nhận lệnh và hiển thị kết quả. Tầng lõi DSA xử lý quy tắc giữ vé và danh sách chờ. Tầng lưu trữ đọc và ghi trạng thái dưới dạng JSON. Khi nạp trạng thái, tầng lõi dựng lại các chỉ mục trong bộ nhớ. Phân tích các đánh đổi trước khi chốt thiết kế và tự cài đặt ít nhất hai cấu trúc dữ liệu cốt lõi đã chọn.

Dùng kiểu dữ liệu, chữ ký và mã lỗi trong [quy ước tích hợp](src/quy-uoc-tich-hop.md). Nếu dùng Python, theo PEP 8 với thụt lề bốn dấu cách, `snake_case` cho hàm và mô-đun, `PascalCase` cho lớp.

## Kiểm thử và duyệt thay đổi

Đặt tên tệp kiểm thử Python theo mẫu `test_*.py` và kiểm thử đủ R1–R4. Dùng đồng hồ giả lập để thử hai khu hết hạn cùng lúc, hủy lặp cùng mã, xác nhận đúng lúc hết hạn và lưu rồi nạp lại với thứ tự chờ giữ nguyên. Đo MC1 và MC2 so với cách quét tuyến tính ở hai mốc 10.000 và 100.000 bản ghi giữ vé giả lập.

Viết tiêu đề commit ngắn, bắt đầu bằng động từ, ví dụ `Kiểm thử hai khu hết hạn cùng lúc`. Trong pull request, nêu mã yêu cầu liên quan, thay đổi về nghiệp vụ hoặc thiết kế và các phép kiểm thử đã chạy. Gắn liên kết công việc nếu có. Mỗi thành viên chịu trách nhiệm phần cài đặt của mình, tự viết D1 và phần biện minh thiết kế trong D3.
