# CLAUDE.md

Tệp này cung cấp hướng dẫn cho Claude Code (claude.ai/code) khi làm việc trong kho mã này.

## Trạng thái dự án và tài liệu chuẩn

Kho mã hiện ở giai đoạn thiết kế và soạn tài liệu. Phạm vi đã thống nhất là mô phỏng một trận chung kết thể thao với hai khu khán đài có sức chứa riêng, lượt giữ vé có thời hạn và danh sách chờ FIFO theo từng khu. Xem [README](README.md) để biết cấu trúc kho. Mã nguồn ứng dụng, bộ kiểm thử và cấu hình build sẽ được bổ sung khi triển khai.

Dùng [de-cuong-bao-cao.md](de-cuong-bao-cao.md) làm hợp đồng chi tiết về nghiệp vụ và DSA: tài liệu này định nghĩa R1–R4, hành vi tại thời điểm biên, bất biến sức chứa, cách truy cập dữ liệu, các cấu trúc dữ liệu ứng viên và yêu cầu lưu trữ. Dùng [ke-hoach-trien-khai-chi-tiet.md](ke-hoach-trien-khai-chi-tiet.md) để xem phân công, ranh giới tích hợp, tình huống kiểm thử, benchmark, kịch bản demo và kế hoạch triển khai chi tiết. [tai-lieu-tham-khao.md](tai-lieu-tham-khao.md) liên kết tài liệu tham khảo với các yêu cầu.

## Các lệnh hiện có

- Liệt kê tài liệu Markdown bằng `rg --files -g '*.md'`. Xem các bản Word cục bộ bằng `rg --files --no-ignore docs`.
- Lệnh chạy ứng dụng sẽ bổ sung khi có mã nguồn. Mỗi thành viên đặt test trong thư mục `tests/` của mình, còn `tests/` ở gốc dành cho kiểm thử tích hợp. Khi có test, xem [AGENTS.md](AGENTS.md) để chọn lệnh chạy toàn bộ hoặc theo từng thư mục.

## Kiến trúc cần giữ khi triển khai

Ứng dụng dự kiến có ba tầng:

- **Presentation:** CLI phân tích lệnh, hiển thị kết quả và chuyển các thao tác nghiệp vụ cho Core.
- **DSA Core:** Sở hữu trạng thái trong bộ nhớ, thực thi R1–R4 và các bất biến về sức chứa/thời gian, điều phối tạo, xác nhận, hủy, hết hạn lượt giữ và cấp lượt từ danh sách chờ.
- **Persistence:** Đọc và ghi snapshot JSON. Khi nạp, Core kiểm tra bản ghi và dựng lại các chỉ mục trong bộ nhớ; không dựa vào thứ tự lưu để tái tạo chỉ mục.

Snapshot lưu cấu hình, thời gian mô phỏng, các bản ghi giữ (kể cả trạng thái kết thúc), thứ tự chờ theo từng khu và bộ đếm mã tiếp theo. Khi khôi phục, dùng số thứ tự tăng dần để giữ nguyên thứ tự chờ và tính lại số chỗ trống từ các lượt đang giữ và đã xác nhận. Lưu rồi nạp một snapshot hợp lệ phải giữ nguyên kết quả tra cứu, lượt sắp hết hạn và người nhận chỗ trống tiếp theo.

Điểm tích hợp quan trọng là giữa R2 và R3: lượt giữ được lấy trên toàn hệ thống theo thứ tự `(expires_at, hold_id)`, trong khi hủy nhắm đến một mã bất kỳ và phải loại lượt đó khỏi cấu trúc theo dõi hạn mà vẫn giữ bản ghi lịch sử. R4 là FIFO riêng theo từng khu. Hủy và hết hạn cần dùng chung quy tắc giải phóng chỗ và cấp lượt cho người chờ.

## Các bất biến nghiệp vụ ảnh hưởng đến triển khai

- Lượt giữ hết hạn khi thời gian mô phỏng chạm mốc hết hạn; chỉ được xác nhận khi thời gian còn trước mốc đó.
- Sức chứa luôn bằng số chỗ trống cộng số lượt đang giữ và đã xác nhận. Một lượt chỉ giải phóng chỗ một lần.
- Mỗi khách chỉ được có tối đa một vị trí hiện tại trong cả hai khu: đang chờ, đang giữ hoặc đã xác nhận. Khách đang chờ không thể yêu cầu giữ trực tiếp.
- Khi tiến giờ, xử lý các lượt đến hạn theo thứ tự `(thời điểm hết hạn, mã giữ)`. Mỗi chỗ được giải phóng chỉ cấp tối đa một lượt mới cho người đầu hàng chờ của đúng khu đó. Lượt mới được tạo trong lúc tiến giờ tính hạn từ mốc đích của lệnh.
- Các lệnh chạy tuần tự; sau mỗi lệnh, kết quả tra cứu, sức chứa và danh sách chờ phải nhất quán.

Các yêu cầu đóng góp cụ thể trong [AGENTS.md](AGENTS.md) cũng áp dụng, bao gồm tự cài đặt ít nhất hai cấu trúc dữ liệu cốt lõi đã chọn và so sánh MC1/MC2 với quét tuyến tính tại các quy mô benchmark đã nêu.
