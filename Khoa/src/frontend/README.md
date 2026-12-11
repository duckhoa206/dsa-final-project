# Frontend đặt vé

[Không gian Khoa](../../README.md) · [Kế hoạch frontend](ke-hoach-frontend.md) · [Giao diện HTTP C++](../../../src/backend/quy-uoc-tich-hop.md#giao-diện-http-cho-react)

Phạm Đức Khoa phụ trách frontend React + Vite. Chạy trang khởi tạo trước, rồi triển khai sơ đồ 2D bằng dữ liệu mẫu theo kế hoạch. Khi ghép với backend, dùng đường dẫn `/api` và giữ trạng thái vé theo kết quả máy chủ.

## Chạy lần đầu

Từ thư mục gốc của repo, dùng Node.js 22.12 trở lên và npm.

```bash
cd Khoa/src/frontend
npm ci
npm run dev
```

Mở địa chỉ Vite in trong terminal, thường là `http://localhost:5173`. Thử sửa dòng tiêu đề trong [`App.jsx`](src/App.jsx) để thấy trang cập nhật. Chạy `npm run build` để tạo `dist/` rồi dùng `npm run preview` nếu cần xem bản build.

Proxy phát triển chuyển `/api` tới `http://127.0.0.1:8080`. Nếu backend dùng cổng khác, đặt biến môi trường `BACKEND_URL` khi chạy Vite.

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
