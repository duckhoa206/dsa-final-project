# Frontend đặt vé React + Vite

Khoa phụ trách giao diện, lớp gọi API và cấu hình Vite. Đọc [hướng dẫn gốc](../../../AGENTS.md), [README frontend](README.md), [kế hoạch giao diện](../../../docs/ke-hoach-frontend.md) và [hợp đồng HTTP](../../../docs/quy-uoc-tich-hop.md#giao-diện-http-cho-react).

- Giữ request trong [`src/api/`](src/api/README.md) và dùng đường dẫn tương đối `/api`. Hiển thị mã lượt, hạn và sức chứa theo dữ liệu backend. Sau khi giữ thành công, tải lại danh sách khu.
- Chỉ dùng [fixture chung](../../../tests/direct_hold_fixture.json) khi bật `VITE_TICKET_MODE=mock`. Hiển thị nhãn **Dữ liệu mẫu** ở chế độ này. Khi backend thật mất kết nối, báo lỗi và cho người dùng thử lại.

## Quy trình chỉnh sửa giao diện

- Dùng Playwright CLI (`playwright-cli`) để mở ứng dụng và kiểm tra các luồng bị ảnh hưởng trên desktop và mobile. Chụp ảnh trước và sau khi sửa phần nhìn, kiểm tra thao tác chính và trạng thái lỗi liên quan. Khi bàn giao, ghi kích thước màn hình, ca đã chạy và kết quả quan sát được. Nếu CLI chưa có hoặc không chạy được, ghi rõ phần chưa kiểm.

## Quy tắc thiết kế bắt buộc

1. Dùng nền đặc cho banner, thẻ lớn và vùng đọc. Có thể dùng ảnh nền bóng đá của mẫu [FM26 Community](https://www.figma.com/design/rxQpAdHrg5uw0cLEvCNqpv/Football-Manager-26-UI-recreation--Community-?node-id=4001-326) ở vùng nhận diện trận đấu. Dành gradient tím–hồng cho nút hành động chính có kích thước nhỏ. Không dùng glow, blob hay gradient trang trí nền dashboard.
2. Căn trái nội dung chính và chừa khoảng trống giữa các phần. Ưu tiên đường kẻ 1 px để phân nhóm. Tránh ba cột thẻ giống hệt nhau và nhiều lớp khung lồng nhau.
3. Giao diện tối dùng nền `#0B0D17`, bề mặt thẻ `#141829` và viền 1 px `#262B45`. Nút chính dạng nhỏ có thể dùng `linear-gradient(90deg, #7C3AED 0%, #EC4899 100%)`. Dùng tím đặc cho nút thao tác hoặc menu phụ khi cần làm nổi bật. Dùng lime `#A3E635` cho trạng thái mở bán, sức chứa còn lại, khu đang chọn và điểm nhấn trên sơ đồ. Dùng chữ có đủ tương phản với nền.
4. Viết nội dung ngắn, cụ thể, tự nhiên và bám thao tác đặt vé. Không dùng từ sáo rỗng như “Next-gen”, “Seamless”, “Revolutionize” hay “Unlock”.
5. Khi thu gọn hoặc mở thanh bên, giữ nguyên màn hình, lựa chọn và dữ liệu đang xem. Trên canvas Figma, xếp các frame desktop và mobile thành khu riêng, chừa khoảng trống để các trạng thái không che nhau.

## Kiểm tra

- Từ `Khoa/src/frontend/`, chạy `npm ci` để cài theo lockfile và `npm run build` để kiểm bản build. Chạy `VITE_TICKET_MODE=mock npm run dev` để thử giao diện bằng fixture.
- Với backend đang chạy, dùng `npm run dev`, chọn khu, nhập mã khách rồi bấm **Giữ chỗ**. Đối chiếu phản hồi `POST /api/holds` trong Network với mã và hạn trên màn hình. Tải lại trang để kiểm sức chứa khi backend vẫn chạy, rồi kiểm một ca lỗi. Ghi rõ đã thử bằng fixture hay qua C++ trong bàn giao.
