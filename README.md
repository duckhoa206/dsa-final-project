# Hệ thống đặt vé sự kiện thể thao

Đồ án nhóm 06 của học phần **Cấu trúc dữ liệu và Giải thuật (DASA230179)**. Hệ thống mô phỏng một trận chung kết với hai khu khán đài. Mỗi khu có sức chứa và danh sách chờ riêng. Khi vé được nhả vì hủy hoặc hết hạn, hệ thống cấp lại cho người chờ lâu nhất của khu đó.

## Bắt đầu

1. Mở README của vai trò mình trong bảng phân công. Xem [kế hoạch triển khai](docs/ke-hoach-trien-khai-chi-tiet.md) để biết mốc học tiếp theo.
2. Đọc [quy ước tích hợp A–D](docs/quy-uoc-tich-hop.md) trước khi viết mã. Dùng cùng kiểu dữ liệu, chữ ký hàm, mã lỗi và ví dụ kiểm thử trong đó.
3. Viết mã C++ trong `src/backend/` của mình và đặt test riêng trong `tests/`. Khoa bắt đầu giao diện từ [kế hoạch frontend](docs/ke-hoach-frontend.md). Tự kiểm tra theo [hướng dẫn đóng góp](AGENTS.md) và lưu commit đứng tên mình.
4. Gửi người duyệt đường dẫn pull request hoặc commit, cách chạy và kết quả kiểm thử. Khi ghép dự án, chương trình chung gọi các mô-đun ngay từ thư mục thành viên. Cập nhật [tiến độ bàn giao](docs/ke-hoach-trien-khai-chi-tiet.md#tiến-độ-bàn-giao) khi phần của mình đã được duyệt và chạy cùng cả hệ thống.

Ứng dụng đặt vé dùng **React + Vite, TypeScript và CSS**. Frontend gọi **FastAPI** qua `/api`, còn lõi **C++17** xử lý nghiệp vụ. Xem [cách chạy frontend](Khoa/src/frontend/README.md) và [cách chạy backend](src/backend/README.md).

## Chạy local

Trên Linux, macOS hoặc WSL, cài **Git, Python 3.11+, uv, Node.js 22.12+ và npm**, cùng **trình biên dịch C++17 và Make**. Lệnh dùng CMake có sẵn trong PATH hoặc để uv tải CMake.

Từ thư mục gốc của repo:

```bash
npm run demo
```

Không cần cài hay build gì trước. **Lần chạy đầu cần mạng** và lâu hơn vì phải tải Asio, Crow, nlohmann/json, thư viện Python, gói npm rồi biên dịch lõi C++. Từ lần sau lệnh này dùng lại những gì đã tải và mở web sau vài giây.

Chỉ phải tải lại khi:

- thư mục `build/`, `node_modules/` hoặc `src/backend/.venv/` bị xóa;
- phiên bản thư viện trong `CMakeLists.txt`, `package-lock.json` hoặc `uv.lock` thay đổi.

Máy chưa cài CMake thì uv chạy một bản tạm và đôi khi phải tải lại bản đó. Muốn tránh, cài cố định một lần bằng `uv tool install cmake`.

Lệnh build và chạy **Crow (C++)**, **FastAPI** và **Vite**, đồng thời chuẩn bị SQLite từ dữ liệu trong repo nếu máy chưa có database. Mở URL sau dòng **Mở web**. Vite ưu tiên cổng 5174, FastAPI 8000 và Crow 8080. Mỗi dịch vụ tự dùng cổng trống nếu cổng ưu tiên đang bận. Nhấn **Ctrl+C** để dừng cả ba.

Đổi cổng bằng biến môi trường đặt trước lệnh:

```bash
TICKETING_WEB_PORT=3000 npm run demo
```

`TICKETING_WEB_PORT` là cổng của trang web. `TICKETING_API_PORT` (FastAPI) và `TICKETING_CROW_PORT` (Crow) đổi tương tự, có thể đặt cùng lúc.

Để bật Gemini và OpenRouter cho trợ lý tư vấn vé, dùng [tệp mẫu `.env.example`](src/backend/.env.example) theo [hướng dẫn cấu hình API](src/backend/README.md#cấu-hình-gemini-và-openrouter).

Lượt giữ được lưu trong `src/backend/.local/holds.json` và nạp lại ở lần chạy sau. Để chạy một phiên demo với dữ liệu riêng, dùng `TICKETING_DATA_DIR=src/backend/.local/demo-moi npm run demo`.

Lịch thi đấu, danh mục ghế và thống kê tổng quan cơ bản có sẵn từ dữ liệu trong repo. Hai bảng thống kê chi tiết đội tuyển và cầu thủ dùng dữ liệu FIFA đã nhập. Xem [cách tải và nhập thống kê FIFA](src/backend/README.md#nhập-thống-kê-đội-tuyển-và-cầu-thủ-fifa) khi máy chưa có dữ liệu này.

## Phân công

Bấm vào tên thư mục để mở không gian làm việc. Cột **Người duyệt** dùng vai trò A–D trong cùng bảng.

|        Thư mục (vai trò)        | Họ và tên         | Phần phụ trách                                                                                                      | Người duyệt |
| :--------------------------------: | -------------------- | ---------------------------------------------------------------------------------------------------------------------- | :------------: |
|    [`Huy/`](Huy/README.md) (A)    | Châu Kim Huy        | **Tra mã vé**, lưu/nạp trạng thái và đo tốc độ tra cứu.                                              |       D       |
|   [`Khoa/`](Khoa/README.md) (B)   | Phạm Đức Khoa     | **Tìm lượt sắp hết hạn**, tiến đồng hồ giả lập, đo tốc độ tìm hạn và làm **frontend**. |       A       |
| [`Thiện/`](Thiện/README.md) (C) | Nguyễn Ngọc Thiện | **Xác nhận và hủy lượt**, cập nhật số vé còn lại.                                                    |       B       |
|  [`Quân/`](Quân/README.md) (D)  | Nguyễn Hoàng Quân | **Xếp chờ và cấp lại vé** đúng khu, chuẩn bị demo.                                                     |       C       |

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

| Đường dẫn                                        | Chứa gì                                                                                                                  |
| ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Thư mục gốc                                       | Hướng dẫn đóng góp và cấu hình build.                                                                             |
| `Huy/`, `Khoa/`, `Thiện/`, `Quân/`         | Không gian chính thức của từng người, gồm mã nguồn, test riêng và tài liệu hoặc kết quả của phần mình. |
| [`docs/`](docs/README.md)                           | Đề bài, báo cáo, kế hoạch, hợp đồng tích hợp và tài liệu tham khảo.                                        |
| [`src/backend/`](src/backend/README.md)             | Mô hình C++ dùng chung, bộ điều phối và lớp HTTP.                                                                 |
| [`Khoa/src/frontend/`](Khoa/src/frontend/README.md) | Ứng dụng React + Vite cho người đặt vé, gồm kế hoạch 2D và 3D.                                                  |
| [`tests/`](tests/README.md)                         | Kiểm thử tích hợp và dữ liệu mẫu dùng chung.                                                                      |
| [`benchmarks/`](benchmarks/README.md)               | Bộ sinh dữ liệu, quy trình đo và tóm tắt dùng chung.                                                              |
