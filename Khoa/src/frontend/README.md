# Frontend đặt vé

[Không gian Khoa](../../README.md) · [Kế hoạch frontend](../../../docs/ke-hoach-frontend.md) · [Hợp đồng HTTP FastAPI](../../../docs/quy-uoc-tich-hop.md#giao-diện-http-cho-react)

Phạm Đức Khoa phụ trách frontend React + Vite, TypeScript và CSS. Màn hình 2D cho phép chọn khu, giữ chỗ và xem mã vé cùng hạn do C++ trả về.

## Chạy lần đầu

Từ thư mục gốc của repo, dùng Node.js 22.12 trở lên và npm.

```bash
cd Khoa/src/frontend
npm ci
npm run dev
```

Mở địa chỉ Vite in trong terminal, mặc định là `http://localhost:5174`. Chạy `npm run build` để kiểm kiểu và tạo `dist/` rồi dùng `npm run preview` nếu cần xem bản build.

Khởi động [Crow và FastAPI](../../../src/backend/README.md#chạy-mốc-giữ-vé-trực-tiếp) trước khi thử giữ chỗ. Proxy Vite chuyển `/api` tới FastAPI tại `http://127.0.0.1:8000`. Nếu FastAPI ở địa chỉ khác, đặt `BACKEND_URL` khi chạy Vite.

Nếu cổng 8000 đang phục vụ dự án khác, giữ Crow ở 8080 và chạy FastAPI đặt vé ở 8001. Từ gốc repo, chạy FastAPI trong một terminal và Vite trong terminal khác.

```sh
uv run --project src/backend --locked uvicorn --app-dir src/backend api:app --host 127.0.0.1 --port 8001
```

```sh
cd Khoa/src/frontend
BACKEND_URL=http://127.0.0.1:8001 npm run dev
```

Kiểm tra đường nối từ Vite bằng `curl -fsS http://localhost:5174/api/sections`. Phản hồi chứa giờ mô phỏng và sức chứa từng khu từ Crow.

Với bản demo 15 vị trí và khả năng khôi phục lượt giữ, xem [cách chạy cùng SQLite và Crow](../../../src/backend/README.md#chạy-demo-world-cup-và-lưu-lượt-giữ).

Để thử độc lập, chạy `VITE_TICKET_MODE=mock npm run dev` từ thư mục frontend. Trang có nhãn **Dữ liệu mẫu**, đọc fixture chung và đặt lại dữ liệu khi tải lại trang. Trong chế độ mặc định, tải lại trang giữ kết quả sức chứa khi backend vẫn chạy.

Để lần theo thao tác, xem `submitHold` trong [App.tsx](src/App.tsx), request trong [tickets.ts](src/api/tickets.ts) và kết quả tại phần hiển thị mã giữ vé trong App.

## Mở file nào

| File hoặc thư mục | Dùng để làm gì |
| --- | --- |
| [`index.html`](index.html) | Trang HTML đầu vào của Vite, nằm ngay ở gốc ứng dụng. |
| [`src/`](src/README.md) | Mã React và CSS. Bắt đầu với `main.tsx` rồi `App.tsx`. |
| [`src/components/`](src/components/README.md) | Các phần giao diện như sơ đồ chọn khu và bảng tóm tắt vé. |
| [`src/api/`](src/api/README.md) | Các hàm gọi backend. |
| [`src/assets/`](src/assets/README.md) | Ảnh và mô hình sẽ được nhập từ mã. |
| [`vite.config.ts`](vite.config.ts), [`package.json`](package.json) | Cấu hình Vite, proxy, thư viện và lệnh chạy. |

Vite có thể dùng thêm `public/` cho tài nguyên cần một URL cố định. Tạo thư mục đó khi có tài nguyên thực tế.

## Kiểm tra giao diện đặt vé

Màn hình dùng các component từ [registry shadcn/ui](https://github.com/shadcn-ui/ui/tree/main/apps/v4/registry/new-york-v4/ui), tùy chỉnh bằng Tailwind và biến màu của ứng dụng. Ảnh sân và sơ đồ tham khảo lấy từ bản Figma frontend. Khu A/B hiển thị theo dữ liệu sức chứa của API.

Từ root chạy `npm run demo` và chọn trận chung kết.

1. Chọn vị trí còn vé trên sơ đồ hoặc từ danh sách. Lõi giữ ghế ngay, giảm sức chứa và trả mã kèm thời gian còn lại. Chọn **Tiếp tục → Xác nhận vé** trong vòng 5 phút để hoàn tất. Chi tiết lượt đang giữ hiển thị đếm ngược theo phút và giây, kể cả khi tra lại mã vé. Tại bước Xác nhận, bấm **Hủy lượt giữ** nếu muốn nhả vé và trở về Chọn vé. Nút **Tra vé** xuất hiện sau khi hoàn tất.
2. Mở một tab khác, chọn cùng vị trí đang giữ, nhập mã khách và bấm **Đăng ký chờ**.
3. Để đồng hồ về 0 hoặc hủy lượt giữ trong **Tra mã vé**. Khi ghế được nhả, lõi cấp lại cho người đầu hàng của chính khu đó. Tra lại mã lượt chờ để thấy trạng thái mới.
4. Kiểm một mã không tồn tại và thử Tab, Enter hoặc phím mũi tên trên thanh tiến trình.


Trang Tra mã vé hiển thị phân khu trên sơ đồ MetLife, mã khách, thời điểm tạo, hạn giữ, trạng thái và giá tham khảo. Sơ đồ dùng dữ liệu ghế demo. Chế độ dữ liệu mẫu hỗ trợ giữ và tra mã, còn các thao tác điều phối dùng backend thật.

## Các trang

| Địa chỉ | Trang |
| --- | --- |
| `/` | Tổng quan: số vé theo trạng thái, lượt sắp hết hạn, hàng chờ, **Vé của tôi** và lượt tạo gần đây. Làm mới mỗi 5 giây. |
| `/lich-thi-dau` | Lịch thi đấu |
| `/dat-ve` | Sơ đồ và danh sách vé, lọc **Còn vé**, giá mô phỏng theo tầng khán đài. Mở trang không tự giữ ghế. |
| `/tra-ve?ma=12` | Tra mã vé, tra luôn mã trên địa chỉ |
| `/thong-ke/bang-xep-hang`, `/thong-ke/giai-dau`, `/thong-ke/doi-tuyen`, `/thong-ke/cau-thu` | Bảng xếp hạng và thống kê |
| `/huong-dan`, `/cai-dat` | Hướng dẫn, Cài đặt |

**Vé của tôi** lưu tối đa 20 lượt tạo trên trình duyệt này (`localStorage`), trạng thái luôn đọc lại từ máy chủ. Tải lại trang khi đang giữ hoặc chờ thì lượt đó được mở lại. Lượt chờ được cấp vé sẽ có thông báo trên đầu trang và ở chuông.

## Bối cảnh World Cup 2026

Bản kết nối FastAPI đọc 104 trận từ danh mục SQLite, gồm ngày, sân, tỷ số và cờ đội tuyển. Ngày trên lịch tính theo giờ địa phương. Dải thông tin trận chung kết trên màn đặt vé hiển thị giờ Việt Nam. [Lịch World Cup của FIFA](https://www.fifa.com/en/tournaments/mens/worldcup/2026/articles/knockout-stage-match-schedule-bracket)

Chỉ trận chung kết (trận 104) có nút **Chọn trận để đặt vé**, và trang **Đặt vé** mở thẳng trận này. Có thể lọc vòng đấu, tìm theo đội hoặc sân, và dùng bộ lọc **Có đặt vé** để đến trận chung kết nhanh hơn. Lịch và kết quả là dữ liệu tham khảo tĩnh. Tổng vé còn lại, số khu còn vé, sức chứa từng khu và giờ mô phỏng lấy từ `GET /api/sections` hoặc fixture của chế độ **Dữ liệu mẫu**.

Nếu một ứng dụng khác đang dùng cổng 8000, chạy FastAPI của đồ án ở cổng trống rồi đặt `BACKEND_URL` cho Vite. Ví dụ, dùng cổng 8012 cho FastAPI rồi chạy `BACKEND_URL=http://127.0.0.1:8012 npm run dev` trong thư mục frontend. Crow vẫn dùng cổng 8080.

### Kiểm tra bảng thống kê

Mở trang bằng Playwright CLI ở kích thước 1440 × 900 và 390 × 844. Cuộn trong danh sách trận, đổi bộ lọc và sang trang tiếp theo. Bấm **Xem thêm** trên mỗi ô để kiểm tra bảng xếp hạng, thống kê giải đấu, nhóm Tấn công và nhóm Chiếc giày vàng. Thử chọn **Kiến tạo** trước khi mở thống kê giải đấu để đối chiếu chỉ số đang chọn. Chuyển giao diện sáng và tối trong Cài đặt để kiểm tra chữ, cờ và ảnh.

Các ô đội tuyển và cầu thủ gọi API thống kê với `?preview=true`. Nếu một bảng tải lỗi, dùng **Thử lại** ngay trên ô đó. Xem cách nhập dữ liệu và ảnh trong [README backend](../../../src/backend/README.md#nhập-thống-kê-đội-tuyển-và-cầu-thủ-fifa).

## Thử sơ đồ tương tác

Trong màn **Đặt vé**, chọn **Khu A · 302** hoặc **Khu B · 303** để phóng vào phân khu. Có thể bấm phân khu trên sơ đồ, dùng nút thu phóng, cuộn chuột hoặc dùng hai ngón trên màn hình cảm ứng. Phím `+`, `-`, các phím mũi tên và `0` cũng điều khiển được sơ đồ khi nó có focus.

Chế độ **Dữ liệu mẫu** có 15 vé, mỗi vị trí trong danh sách có một vé riêng. Chọn chấm ghế có màu hoặc nút **Chọn ghế**, nhập mã khách rồi giữ chỗ. Phân khu chỉ chuyển sang xám khi hết toàn bộ vé của phân khu đó. Hàng và số ghế là vị trí mô phỏng, còn yêu cầu giữ vé gửi mã khu A/B theo hợp đồng API hiện tại.

Danh sách bên phải dùng các phân khu và giá USD từ ảnh tham khảo Ticketmaster. Rê chuột hoặc dùng Tab để làm nổi khu tương ứng. Khi chạy với backend thật, chỉ hai vị trí A/B nhận giữ vé. Các vị trí khác hiển thị giá mẫu. Trên desktop, danh sách cuộn riêng trong chiều cao của sơ đồ.

## Bong bóng trợ lý và kiểm thử frontend

Bấm **Mở trợ lý vé** ở góc dưới bên phải. Giữ và kéo bằng chuột hoặc cảm ứng, hoặc dùng Alt và phím mũi tên khi bong bóng có focus. Vị trí kéo chỉ có hiệu lực đến khi tải lại trang. Mở hoặc tải lại web sẽ đưa bong bóng về góc dưới bên phải. Khung chat theo mẫu Lucian #086, có hiệu ứng hiện dần câu trả lời và nút **Dừng**, **Tạo lại**. Khi bật giảm chuyển động, nội dung hiện đầy đủ sau khi API phản hồi. Các câu về số chỗ, lượt chờ, tra mã và thời hạn được trả lời từ quy tắc và sức chứa hiện tại. Với câu hỏi mở hoặc đề nghị tư vấn, backend thử Gemini và tự trả lời cục bộ nếu dịch vụ chưa được cấu hình hoặc lỗi. [Cấu hình Gemini](../../../src/backend/README.md#trợ-lý-tư-vấn-vé).

Chạy `npm run test:fe` từ root. Lệnh dùng React, FastAPI và C++ với SQLite và snapshot tạm. Đồng hồ của bộ test tăng tốc để kiểm hết hạn và cấp lại tự động. Playwright ghi ảnh và trace trong `build/local/playwright/`. Các ca bố cục kiểm ở 390, 768 và 1440 px trong chế độ sáng/tối và giảm chuyển động.


Chọn **Cách đặt vé** để xem các bước từ Lịch thi đấu, chọn ghế, xác nhận đến tra mã vé. Bạn có thể thử “Còn ghế nào trống?”, “Giữ vé bao lâu?”, “Tìm 2 vé dưới 100 USD”, “Nội quy mang túi ra sao?” và “Thanh toán bị lỗi”. Thẻ vé đưa đến khu tương ứng trên sơ đồ. Phiếu hỗ trợ hiển thị mã để đối chiếu trong SQLite.
