# CLAUDE.md

Tệp này cung cấp hướng dẫn cho Claude Code (claude.ai/code) khi làm việc trong kho mã này.

## Trạng thái dự án và tài liệu chuẩn

Phạm vi là mô phỏng một trận chung kết thể thao với hai khu khán đài, lượt giữ vé có thời hạn và hàng chờ theo từng khu. Backend dùng C++. Khoa phụ trách [frontend React + Vite](Khoa/src/frontend/README.md). Xem [README](README.md) để biết cấu trúc kho.

Dùng [de-cuong-bao-cao.md](de-cuong-bao-cao.md) làm hợp đồng chi tiết về nghiệp vụ và DSA: tài liệu này định nghĩa R1–R4, hành vi tại thời điểm biên, bất biến sức chứa, cách truy cập dữ liệu, các cấu trúc dữ liệu ứng viên và yêu cầu lưu trữ. Dùng [ke-hoach-trien-khai-chi-tiet.md](ke-hoach-trien-khai-chi-tiet.md) để xem phân công, ranh giới tích hợp, tình huống kiểm thử, benchmark, kịch bản demo và kế hoạch triển khai chi tiết. [tai-lieu-tham-khao.md](tai-lieu-tham-khao.md) liên kết tài liệu tham khảo với các yêu cầu.

## Các lệnh hiện có

- Liệt kê tài liệu Markdown bằng `rg --files -g '*.md'`. Xem các bản Word cục bộ bằng `rg --files --no-ignore docs`.
- Xem [README frontend](Khoa/src/frontend/README.md) để chạy bản React. Test riêng C++ đặt trong `tests/` của từng người. `tests/` ở gốc dành cho kiểm thử tích hợp.

## Kiến trúc cần giữ khi triển khai

Ứng dụng dự kiến có ba tầng:

- **Presentation:** React hiển thị giao diện đặt vé 2D/3D và gửi thao tác qua HTTP. CLI là công cụ thử lõi C++.
- **DSA Core:** Sở hữu trạng thái trong bộ nhớ, thực thi R1–R4 và các bất biến về sức chứa/thời gian, điều phối tạo, xác nhận, hủy, hết hạn lượt giữ và cấp lượt từ danh sách chờ.
- **Persistence:** Đọc và ghi snapshot JSON. Khi nạp, Core kiểm tra bản ghi và dựng lại các chỉ mục trong bộ nhớ; không dựa vào thứ tự lưu để tái tạo chỉ mục.

Snapshot lưu cấu hình, đồng hồ, bản ghi, thứ tự mã chờ theo khu và mã tiếp theo. Khi khôi phục, dùng thứ tự mảng chờ và tính lại chỗ trống từ lượt đang giữ và đã xác nhận. Xem [quy ước tích hợp](src/backend/quy-uoc-tich-hop.md) để lấy định dạng JSON và giao diện HTTP.

Điểm tích hợp quan trọng là giữa R2 và R3: lượt giữ được lấy trên toàn hệ thống theo thứ tự `(expires_at, hold_id)`, trong khi hủy nhắm đến một mã bất kỳ và phải loại lượt đó khỏi cấu trúc theo dõi hạn mà vẫn giữ bản ghi lịch sử. R4 là FIFO riêng theo từng khu. Hủy và hết hạn cần dùng chung quy tắc giải phóng chỗ và cấp lượt cho người chờ.

## Các bất biến nghiệp vụ ảnh hưởng đến triển khai

- Lượt giữ hết hạn khi thời gian mô phỏng chạm mốc hết hạn; chỉ được xác nhận khi thời gian còn trước mốc đó.
- Sức chứa luôn bằng số chỗ trống cộng số lượt đang giữ và đã xác nhận. Một lượt chỉ giải phóng chỗ một lần.
- Mỗi khách chỉ được có tối đa một vị trí hiện tại trong cả hai khu: đang chờ, đang giữ hoặc đã xác nhận. Khách đang chờ không thể yêu cầu giữ trực tiếp.
- Khi tiến giờ, xử lý các lượt đến hạn theo thứ tự `(thời điểm hết hạn, mã giữ)`. Mỗi chỗ được giải phóng chỉ cấp tối đa một lượt mới cho người đầu hàng chờ của đúng khu đó. Lượt mới được tạo trong lúc tiến giờ tính hạn từ mốc đích của lệnh.
- Các lệnh chạy tuần tự; sau mỗi lệnh, kết quả tra cứu, sức chứa và danh sách chờ phải nhất quán.

Các yêu cầu đóng góp cụ thể trong [AGENTS.md](AGENTS.md) cũng áp dụng, bao gồm tự cài đặt ít nhất hai cấu trúc dữ liệu cốt lõi đã chọn và so sánh MC1/MC2 với quét tuyến tính tại các quy mô benchmark đã nêu.
