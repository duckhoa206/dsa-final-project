# Frontend đặt vé

[Không gian Khoa](../../README.md) · [Kế hoạch frontend](../../../docs/ke-hoach-frontend.md) · [Giao diện HTTP C++](../../../docs/quy-uoc-tich-hop.md#giao-diện-http-cho-react)

Phạm Đức Khoa phụ trách frontend React + Vite. Màn hình 2D cho phép chọn khu, giữ chỗ và xem mã vé cùng hạn do C++ trả về.

## Chạy lần đầu

Từ thư mục gốc của repo, dùng Node.js 22.12 trở lên và npm.

```bash
cd Khoa/src/frontend
npm ci
npm run dev
```

Mở địa chỉ Vite in trong terminal, thường là `http://localhost:5173`. Chạy `npm run build` để tạo `dist/` rồi dùng `npm run preview` nếu cần xem bản build.

Khởi động [backend C++](../../../src/backend/README.md#chạy-mốc-giữ-vé-trực-tiếp) trước khi thử giữ chỗ. Proxy Vite chuyển `/api` tới `http://127.0.0.1:8080`. Nếu backend ở địa chỉ khác, đặt `BACKEND_URL` khi chạy Vite.

Để thử độc lập, chạy `VITE_TICKET_MODE=mock npm run dev` từ thư mục frontend. Trang có nhãn **Dữ liệu mẫu**, đọc fixture chung và đặt lại dữ liệu khi tải lại trang. Trong chế độ mặc định, tải lại trang giữ kết quả sức chứa khi backend vẫn chạy.

Để lần theo thao tác, xem `submitHold` trong [App.jsx](src/App.jsx), request trong [tickets.js](src/api/tickets.js) và kết quả tại phần hiển thị mã giữ vé trong App.

## Mở file nào

| File hoặc thư mục | Dùng để làm gì |
| --- | --- |
| [`index.html`](index.html) | Trang HTML đầu vào của Vite, nằm ngay ở gốc ứng dụng. |
| [`src/`](src/README.md) | Mã React và CSS. Bắt đầu với `main.jsx` rồi `App.jsx`. |
| [`src/components/`](src/components/README.md) | Các phần giao diện như sơ đồ chọn khu và bảng tóm tắt vé. |
| [`src/api/`](src/api/README.md) | Các hàm gọi backend. |
| [`src/assets/`](src/assets/README.md) | Ảnh và mô hình sẽ được nhập từ mã. |
| [`vite.config.js`](vite.config.js), [`package.json`](package.json) | Cấu hình Vite, proxy, thư viện và lệnh chạy. |

Vite có thể dùng thêm `public/` cho tài nguyên cần một URL cố định. Tạo thư mục đó khi có tài nguyên thực tế.
