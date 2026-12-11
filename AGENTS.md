# Hướng dẫn đóng góp cho dự án

## Cấu trúc dự án

Đồ án nhóm DASA230179 mô phỏng việc giữ vé có thời hạn cho một trận chung kết thể thao. Mỗi khu khán đài có sức chứa và danh sách chờ riêng, phục vụ theo thứ tự đến.

Dự án dùng C++ cho backend và React + Vite cho frontend. Xem [đề cương](de-cuong-bao-cao.md) và [kế hoạch triển khai](ke-hoach-trien-khai-chi-tiet.md) để nắm phần việc. Mỗi thành viên đặt mã C++ trong `src/backend/` và test riêng trong `tests/` dưới thư mục của mình. [`src/backend/` ở gốc](src/backend/README.md) chứa mã dùng chung và lớp HTTP. Khoa phụ trách [frontend](Khoa/src/frontend/README.md). [`tests/` ở gốc](tests/README.md) chứa ca kiểm thử xuyên nhiều phần.

## Phát triển và chạy kiểm thử

Chạy `rg --files -g '*.md'` từ gốc để liệt kê các tài liệu Markdown. [README frontend](Khoa/src/frontend/README.md) có lệnh cài, chạy và build React. Ghi lệnh build và kiểm thử C++ vào [README backend](src/backend/README.md) khi có cấu hình thực thi.

## Kiến trúc và quy ước mã nguồn

Tầng giao diện nhận lệnh và hiển thị kết quả. Tầng lõi DSA xử lý quy tắc giữ vé và danh sách chờ. Tầng lưu trữ đọc và ghi trạng thái dưới dạng JSON. Khi nạp trạng thái, tầng lõi dựng lại các chỉ mục trong bộ nhớ. Phân tích các đánh đổi trước khi chốt thiết kế và tự cài đặt ít nhất hai cấu trúc dữ liệu cốt lõi đã chọn.

Dùng kiểu dữ liệu, chữ ký, giao diện HTTP và mã lỗi trong [quy ước tích hợp](src/backend/quy-uoc-tich-hop.md). Đặt tên tệp và hàm C++ nhất quán theo `snake_case`, kiểu dữ liệu theo `PascalCase`.

## Kiểm thử và duyệt thay đổi

Đặt tên tệp kiểm thử C++ theo mẫu `test_*.cpp` và kiểm thử đủ R1–R4. Dùng đồng hồ giả lập để thử hai khu hết hạn cùng lúc, hủy lặp cùng mã, xác nhận đúng lúc hết hạn và lưu rồi nạp lại với thứ tự chờ giữ nguyên. Đo MC1 và MC2 so với cách quét tuyến tính ở hai mốc 10.000 và 100.000 bản ghi giữ vé giả lập.

Viết tiêu đề commit ngắn, bắt đầu bằng động từ, ví dụ `Kiểm thử hai khu hết hạn cùng lúc`. Trong pull request, nêu mã yêu cầu liên quan, thay đổi về nghiệp vụ hoặc thiết kế và các phép kiểm thử đã chạy. Gắn liên kết công việc nếu có. Mỗi thành viên chịu trách nhiệm phần cài đặt của mình, tự viết D1 và phần biện minh thiết kế trong D3.
