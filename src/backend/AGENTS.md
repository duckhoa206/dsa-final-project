# Bộ điều phối C++ và FastAPI

Đọc [hướng dẫn gốc](../../AGENTS.md), [quy ước tích hợp](../../docs/quy-uoc-tich-hop.md) và [README backend](README.md) trước khi sửa. Phạm vi này gồm mô hình dùng chung, `TicketService`, các route Crow và FastAPI. Phối hợp với người phụ trách workspace tương ứng khi đổi điểm nối của mô-đun.

- Giữ logic kiểm tra nghiệp vụ và cập nhật vé trong lõi. Crow gọi bộ điều phối và chuyển kết quả thành mã HTTP cùng JSON theo hợp đồng. FastAPI chuyển tiếp các route web, giữ mã HTTP và JSON nghiệp vụ. CLI gọi cùng lõi.
- Giữ giờ mô phỏng và sức chứa ở backend. Một yêu cầu bị từ chối phải giữ nguyên trạng thái. Giữ việc đọc và cập nhật trạng thái dùng chung trong vùng đồng bộ của lớp HTTP khi thêm route.

## Kiểm tra

- Từ gốc repo, chạy `cmake -S . -B build`, `cmake --build build` và `ctest --test-dir build --output-on-failure`. Xem điều kiện cài Asio và Crow trong [README](README.md#chạy-mốc-giữ-vé-trực-tiếp). Thêm `-DTICKETING_BUILD_HTTP=OFF` khi cấu hình một thư mục build riêng cho lõi và CLI.
- Với luồng giữ vé, chạy Crow và FastAPI theo README rồi dùng `curl` qua FastAPI để kiểm sức chứa, tạo lượt và tra lại mã. Đối chiếu với [fixture](../../tests/direct_hold_fixture.json). Thử thêm yêu cầu bị từ chối và ca lõi không phản hồi.
