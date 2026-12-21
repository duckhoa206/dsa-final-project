# Kế hoạch frontend đặt vé

[Cách chạy frontend](../Khoa/src/frontend/README.md) · [Phân công của Khoa](../Khoa/README.md) · [Quy ước backend](quy-uoc-tich-hop.md)

**Phạm Đức Khoa** phụ trách giao diện React + Vite, TypeScript và CSS. Mục tiêu là một trang cho khán giả xem trận đấu, chọn khu khán đài và đặt vé. Bản đầu chọn theo khu A/B và dùng sức chứa của backend C++.

## Luồng người mua

1. Xem thông tin trận đấu và bấm **Chọn chỗ**.
2. Chọn khu trên sơ đồ **2D**. Có thể chuyển sang **3D** để xoay sân và chọn cùng khu. Giữ nguyên lựa chọn khi đổi chế độ.
3. Xem khu đã chọn và số chỗ còn lại, nhập mã khách rồi bấm **Giữ chỗ**. Khu hết vé hiển thị lựa chọn **Tham gia hàng chờ**.
4. Xem mã lượt và thời hạn do hệ thống trả về. Người mua dùng mã để tra lại, xác nhận hoặc hủy lượt. Sau thao tác thành công, cập nhật lại số chỗ còn lại.

## Thứ tự triển khai

| Bước | Việc Khoa làm | Khi nào xong |
| --- | --- | --- |
| 1. Làm quen với khung | Chạy Vite. Sửa thử `App.tsx` và stylesheet để xem trình duyệt cập nhật. | Mở được trang và build được bằng `npm run build`. |
| 2. Luồng 2D bằng dữ liệu mẫu | Dựng phần thông tin trận, sơ đồ hai khu, bảng chọn vé và tra mã. Giữ một trạng thái khu đang chọn trong React. | Có thể thử đầy đủ thao tác chọn khu trên máy tính và điện thoại, gồm cả khu hết vé. |
| 3. Nối HTTP qua FastAPI | Gom lệnh gọi HTTP vào `src/api/`. Nối xem khu, giữ chỗ, đăng ký chờ, tra mã, xác nhận và hủy. Xử lý trạng thái đang tải, kết quả và mã lỗi từ backend. | Cả luồng 2D chạy bằng dữ liệu thật của backend. Khi mất kết nối hoặc yêu cầu bị từ chối, trang giải thích được lý do và cho thử lại. |
| 4. Thêm 3D theo yêu cầu | Thêm component riêng để hiển thị một mô hình sân `.glb` đơn giản bằng `<model-viewer>`. Hai nút trên mô hình gọi cùng thao tác chọn khu với bản 2D. Tải component, thư viện và mô hình khi bật **3D**. | 2D mở và đặt vé bình thường trước khi tải 3D. Quay lại 2D vẫn giữ đúng khu đã chọn. |
| 5. Kiểm tra trước demo | Chạy trên điện thoại, thử thao tác bằng bàn phím, chế độ giảm chuyển động, lỗi tải mô hình và luồng hết vé. | Chọn khu, giữ vé, tra mã, xác nhận và vào hàng chờ đều có phản hồi rõ. Khi 3D lỗi, 2D vẫn dùng được. |

## Chuyển động và hiệu năng

- Dùng CSS để làm nổi khu vừa chọn và trượt bảng vé vào. Ưu tiên `transform` và `opacity`. Tôn trọng tùy chọn `prefers-reduced-motion`.
- Mở DevTools Network trên một lượt tải sạch và kiểm tra yêu cầu tải viewer và `.glb` chỉ xuất hiện sau khi bật 3D. Dùng mô hình ít chi tiết rồi thử thao tác xoay và chạm chọn khu trên điện thoại thật.
- Số chỗ, trạng thái lượt và thời hạn lấy từ backend. Khi demo dùng đồng hồ giả lập, hiển thị phút mô phỏng theo dữ liệu máy chủ.

Tham khảo [khởi tạo Vite](https://vite.dev/guide/), [tải component theo yêu cầu trong React](https://react.dev/reference/react/lazy) và [tài liệu model-viewer](https://modelviewer.dev/docs/).
