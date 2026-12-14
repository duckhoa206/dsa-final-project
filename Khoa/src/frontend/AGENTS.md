# Frontend đặt vé React + Vite

Khoa phụ trách giao diện, lớp gọi API và cấu hình Vite. Đọc [hướng dẫn gốc](../../../AGENTS.md), [README frontend](README.md), [kế hoạch giao diện](../../../docs/ke-hoach-frontend.md) và [hợp đồng HTTP](../../../docs/quy-uoc-tich-hop.md#giao-diện-http-cho-react).

- Giữ request trong [`src/api/`](src/api/README.md) và dùng đường dẫn tương đối `/api`. Hiển thị mã lượt, hạn và sức chứa theo dữ liệu backend. Sau khi giữ thành công, tải lại danh sách khu.
- Chỉ dùng [fixture chung](../../../tests/direct_hold_fixture.json) khi bật `VITE_TICKET_MODE=mock`. Hiển thị nhãn **Dữ liệu mẫu** ở chế độ này. Khi backend thật mất kết nối, báo lỗi và cho người dùng thử lại.

## Kiểm tra

- Từ `Khoa/src/frontend/`, chạy `npm ci` để cài theo lockfile và `npm run build` để kiểm bản build. Chạy `VITE_TICKET_MODE=mock npm run dev` để thử giao diện bằng fixture.
- Với backend đang chạy, dùng `npm run dev`, chọn khu, nhập mã khách rồi bấm **Giữ chỗ**. Đối chiếu phản hồi `POST /api/holds` trong Network với mã và hạn trên màn hình. Tải lại trang để kiểm sức chứa khi backend vẫn chạy, rồi kiểm một ca lỗi. Ghi rõ đã thử bằng fixture hay qua C++ trong bàn giao.
