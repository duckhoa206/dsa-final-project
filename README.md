# Hệ thống đặt vé sự kiện thể thao

Đồ án nhóm 06 của học phần **Cấu trúc dữ liệu và Giải thuật (DASA230179)**. Hệ thống mô phỏng một trận chung kết với hai khu khán đài. Mỗi khu có sức chứa và danh sách chờ riêng. Khi vé được nhả vì hủy hoặc hết hạn, hệ thống cấp lại cho người chờ lâu nhất của khu đó.

## Bắt đầu

1. Mở README của vai trò mình trong bảng phân công. Xem [kế hoạch triển khai](ke-hoach-trien-khai-chi-tiet.md) để biết mốc học tiếp theo.
2. Đọc [quy ước tích hợp A–D](src/backend/quy-uoc-tich-hop.md) trước khi viết mã. Dùng cùng kiểu dữ liệu, chữ ký hàm, mã lỗi và ví dụ kiểm thử trong đó.
3. Viết mã C++ trong `src/backend/` của mình và đặt test riêng trong `tests/`. Khoa bắt đầu giao diện từ [kế hoạch frontend](Khoa/src/frontend/ke-hoach-frontend.md). Tự kiểm tra theo [hướng dẫn đóng góp](AGENTS.md) và lưu commit đứng tên mình.
4. Gửi người duyệt đường dẫn pull request hoặc commit, cách chạy và kết quả kiểm thử. Khi ghép dự án, chương trình chung gọi các mô-đun ngay từ thư mục thành viên. Cập nhật [tiến độ bàn giao](ke-hoach-trien-khai-chi-tiet.md#tiến-độ-bàn-giao) khi phần của mình đã được duyệt và chạy cùng cả hệ thống.

Ứng dụng đặt vé dùng **React + Vite** cho giao diện và **C++** cho backend. [README frontend](Khoa/src/frontend/README.md) có lệnh chạy khung ban đầu.

## Phân công

Bấm vào tên thư mục để mở không gian làm việc. Cột **Người duyệt** dùng vai trò A–D trong cùng bảng.

| Thư mục (vai trò) | Họ và tên | Phần phụ trách | Người duyệt |
| :---: | --- | --- | :---: |
| [`Huy/`](Huy/README.md) (A) | Châu Kim Huy | **Tra mã vé**, lưu/nạp trạng thái và đo tốc độ tra cứu. | D |
| [`Khoa/`](Khoa/README.md) (B) | Phạm Đức Khoa | **Tìm lượt sắp hết hạn**, tiến đồng hồ giả lập, đo tốc độ tìm hạn và làm **frontend**. | A |
| [`Thiện/`](Thiện/README.md) (C) | Nguyễn Ngọc Thiện | **Xác nhận và hủy lượt**, cập nhật số vé còn lại. | B |
| [`Quân/`](Quân/README.md) (D) | Nguyễn Hoàng Quân | **Xếp chờ và cấp lại vé** đúng khu, chuẩn bị demo. | C |

B và C thống nhất cách cập nhật lượt đã hủy trong cấu trúc theo dõi hạn. C và D ghép luồng nhả vé với luồng cấp lại. Mỗi thành viên viết test, lưu commit và giải thích quyết định thiết kế cho phần mình.

```mermaid
flowchart LR
    A["A · Tra mã và lưu trạng thái"] -->|Mã giữ và bản ghi| B["B · Theo dõi hết hạn"]
    A -->|Tra bản ghi để hủy| C["C · Hủy và nhả vé"]
    B -->|Lượt đến hạn| C
    C -->|Vé vừa nhả| D["D · Hàng chờ và cấp lại"]
    D -->|Thứ tự chờ| A
```

## Cấu trúc kho dự án

| Đường dẫn | Chứa gì |
| --- | --- |
| Thư mục gốc | Kế hoạch triển khai, đề cương báo cáo, tài liệu tham khảo và hướng dẫn đóng góp. |
| `Huy/`, `Khoa/`, `Thiện/`, `Quân/` | Không gian chính thức của từng người, gồm mã nguồn, test riêng và tài liệu hoặc kết quả của phần mình. |
| [`docs/`](docs/README.md) | Bản Word của đề chính thức và báo cáo Nhóm 06 trong bản làm việc của nhóm. |
| [`src/backend/`](src/backend/README.md) | Mô hình C++ dùng chung, bộ điều phối và lớp HTTP. |
| [`Khoa/src/frontend/`](Khoa/src/frontend/README.md) | Ứng dụng React + Vite cho người đặt vé, gồm kế hoạch 2D và 3D. |
| [`tests/`](tests/README.md) | Kiểm thử tích hợp và dữ liệu mẫu dùng chung. |
| [`benchmarks/`](benchmarks/README.md) | Bộ sinh dữ liệu, quy trình đo và tóm tắt dùng chung. |
