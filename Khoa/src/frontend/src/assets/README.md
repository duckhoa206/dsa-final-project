# Tài nguyên giao diện

[Mã React](../README.md) · [Kế hoạch frontend](../../../../../docs/ke-hoach-frontend.md)

Khoa lưu ảnh sự kiện và mô hình sân `.glb` tại đây khi có file. Mô hình 3D nên được nhập hoặc tham chiếu từ component 3D để trang 2D không tải mô hình ngay khi mở.

## Sơ đồ MetLife tương tác

`stadium-map.svg` là bản vector MetLife có sẵn từ Figma. Chạy `python3 scripts/extract-stadium-map.py` từ thư mục frontend để tạo lại dữ liệu đường viền 146 phân khu trong `stadium-sections.json` và phần sân trong `stadium-field.svg`. Sân trong file này vẽ theo bóng bầu dục Mỹ nên web không dùng, mà tự vẽ sân bóng đá trong `StadiumSeatMap.tsx`.

Hàng ghế là hình học minh họa được vẽ trên các phân khu. Khu A của backend dùng vị trí 302, khu B dùng vị trí 303. Số vé lấy từ API hoặc fixture. Ở chế độ **Dữ liệu mẫu**, cả 15 dòng được cấp một vé riêng, kể cả nhiều hàng trong cùng phân khu. Mã hàng và ghế trên sơ đồ chỉ để minh họa vì hợp đồng giữ vé nhận mã khu, chưa nhận mã ghế.

## Cờ đội tuyển

14 cờ SVG dùng trên lịch thi đấu được lưu trong [teams](teams/README.md) cùng phiên bản nguồn và giấy phép. Vite lấy cờ trực tiếp từ các file này.

Avatar tài khoản demo dùng `hcmute-avatar-round.png`, sao chép từ tài nguyên frontend của dự án Hackathon UTE (SENTINAL). Logo được đóng gói cùng ứng dụng.
