# Frontend đặt vé React + Vite

Khoa phụ trách giao diện, lớp gọi API và cấu hình Vite. Đọc [hướng dẫn gốc](../../../AGENTS.md), [README frontend](README.md), kế hoạch giao diện và hợp đồng HTTP.

- Giữ request trong [`src/api/`](src/api/README.md) và dùng đường dẫn tương đối `/api`. Hiển thị mã lượt, hạn và sức chứa theo dữ liệu backend. Sau khi giữ thành công, tải lại danh sách khu.
- Chỉ dùng [fixture chung](../../../tests/direct_hold_fixture.json) khi bật `VITE_TICKET_MODE=mock`. Hiển thị nhãn **Dữ liệu mẫu** ở chế độ này. Khi backend thật mất kết nối, báo lỗi và cho người dùng thử lại.

## Quy trình chỉnh sửa giao diện

- Dùng Playwright CLI (`playwright-cli`) để mở ứng dụng và kiểm tra các luồng bị ảnh hưởng trên desktop và mobile. Chụp ảnh trước và sau khi sửa phần nhìn, kiểm tra thao tác chính và trạng thái lỗi liên quan. Khi bàn giao, ghi kích thước màn hình, ca đã chạy và kết quả quan sát được. Nếu CLI chưa có hoặc không chạy được, ghi rõ phần chưa kiểm.

## Quy tắc thiết kế bắt buộc

1. Nền trang phẳng theo mặc định, khung và vùng đọc dùng nền đặc. Dải thông tin trận đấu dùng xanh sân và là nơi duy nhất có nền đậm. Hai lớp nền chuyển động chỉ bật khi người dùng tự bật trong Cài đặt. Không thêm glow, blob hay gradient trang trí mới. Bóng đổ chỉ dùng cho lớp nổi (hộp bật ra, bong bóng trợ lý).
2. Mọi trang dùng chung một cột nội dung rộng tối đa `--content-max`, canh giữa trên màn rộng; bên trong cột thì căn trái nội dung chính và chừa khoảng trống giữa các phần. Ưu tiên đường kẻ 1 px để phân nhóm. Tránh ba cột thẻ giống hệt nhau và nhiều lớp khung lồng nhau. Điểm nhấn duy nhất là tấm vé (`TicketStub`), mọi lượt giữ đang mở hiện bằng component này.
3. Mọi màu, cỡ chữ và bo góc lấy từ biến trong [`src/styles.css`](src/styles.css), không viết số rời trong component. Chữ dùng Be Vietnam Pro, năm cỡ `--fs-s` đến `--fs-2xl`, ba độ đậm 400, 600, 700. Bo góc dùng `--r-control` cho nút và ô nhập, `--r-box` cho khung, `--r-pill` cho nhãn trạng thái. Cam là màu chủ đạo cho nút chính, khu còn vé và cuống vé. Chữ và liên kết cam dùng `--brand-accent`, không đặt chữ bằng `--color-primary`. Khu đang chọn trên sơ đồ dùng xanh dương viền đậm. Sơ đồ SVG được dùng đơn vị và màu riêng.
   Xác nhận, hủy và hết hạn vé luôn báo qua `announceOutcome` để hiện `OutcomeDialog`, kèm mã vé, vị trí và giá.
4. Viết nội dung ngắn, cụ thể, tự nhiên và bám thao tác đặt vé. Không dùng từ sáo rỗng như “Next-gen”, “Seamless”, “Revolutionize” hay “Unlock”.
5. Khi thu gọn hoặc mở thanh bên, giữ nguyên màn hình, lựa chọn và dữ liệu đang xem. Trên canvas Figma, xếp các frame desktop và mobile thành khu riêng, chừa khoảng trống để các trạng thái không che nhau.

## Kiểm tra

- Từ `Khoa/src/frontend/`, chạy `npm ci` để cài theo lockfile và `npm run build` để kiểm bản build. Chạy `VITE_TICKET_MODE=mock npm run dev` để thử giao diện bằng fixture.
- Với backend đang chạy, dùng `npm run dev`, chọn khu, nhập mã khách rồi bấm **Giữ chỗ**. Đối chiếu phản hồi `POST /api/holds` trong Network với mã và hạn trên màn hình. Tải lại trang để kiểm sức chứa khi backend vẫn chạy, rồi kiểm một ca lỗi. Ghi rõ đã thử bằng fixture hay qua C++ trong bàn giao.
