# Kết nối với backend

[Mã React](../README.md) · [Giao diện HTTP C++](../../../../../src/backend/quy-uoc-tich-hop.md#giao-diện-http-cho-react)

Khoa gom các lời gọi `fetch` vào đây. Bắt đầu với lấy danh sách khu, sau đó nối giữ chỗ, chờ, tra mã, xác nhận và hủy. Các hàm dùng đường dẫn tương đối `/api` và chuyển kết quả HTTP thành dữ liệu hoặc mã lỗi để component hiển thị.
