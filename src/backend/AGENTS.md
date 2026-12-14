# Bộ điều phối và HTTP C++

Đọc [hướng dẫn gốc](../../AGENTS.md), [quy ước tích hợp](../../docs/quy-uoc-tich-hop.md) và [README backend](README.md) trước khi sửa. Phạm vi này gồm mô hình dùng chung, `TicketService` và các route Crow. Phối hợp với người phụ trách workspace tương ứng khi đổi điểm nối của mô-đun.

- Giữ logic kiểm tra nghiệp vụ và cập nhật vé trong lõi. Route HTTP đọc đầu vào, gọi bộ điều phối và chuyển kết quả thành mã HTTP cùng JSON theo hợp đồng. CLI gọi cùng lõi.
- Giữ giờ mô phỏng và sức chứa ở backend. Một yêu cầu bị từ chối phải giữ nguyên trạng thái. Giữ việc đọc và cập nhật trạng thái dùng chung trong vùng đồng bộ của lớp HTTP khi thêm route.

## Kiểm tra

- Từ gốc repo, chạy `cmake -S . -B build`, `cmake --build build` và `ctest --test-dir build --output-on-failure`. Xem điều kiện cài Asio và Crow trong [README](README.md#chạy-mốc-giữ-vé-trực-tiếp). Thêm `-DTICKETING_BUILD_HTTP=OFF` khi cấu hình một thư mục build riêng cho lõi và CLI.
- Với luồng giữ vé, chạy `./build/ticket_http` và dùng các lệnh `curl` trong README để kiểm tra sức chứa, tạo lượt và tra lại mã. Đối chiếu cả mã HTTP lẫn nội dung với [fixture](../../tests/direct_hold_fixture.json). Kiểm tra thêm yêu cầu sai hoặc khu đầy và xác nhận số vé giữ nguyên sau khi bị từ chối.
