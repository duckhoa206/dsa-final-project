# Hệ thống đặt vé sự kiện thể thao

Đồ án nhóm 06 của học phần **Cấu trúc dữ liệu và Giải thuật (DASA230179)**. Hệ thống mô phỏng một trận chung kết với hai khu khán đài. Mỗi khu có sức chứa và danh sách chờ riêng. Khi vé được nhả vì hủy hoặc hết hạn, hệ thống cấp lại cho người chờ lâu nhất của khu đó.

## Bắt đầu

1. Mở README của vai trò mình trong bảng phân công. Xem [kế hoạch triển khai](docs/ke-hoach-trien-khai-chi-tiet.md) để biết mốc học tiếp theo.
2. Đọc [quy ước tích hợp A–D](docs/quy-uoc-tich-hop.md) trước khi viết mã. Dùng cùng kiểu dữ liệu, chữ ký hàm, mã lỗi và ví dụ kiểm thử trong đó.
3. Viết mã C++ trong `src/backend/` của mình và đặt test riêng trong `tests/`. Khoa bắt đầu giao diện từ [kế hoạch frontend](docs/ke-hoach-frontend.md). Tự kiểm tra theo [hướng dẫn đóng góp](AGENTS.md) và lưu commit đứng tên mình.
4. Gửi người duyệt đường dẫn pull request hoặc commit, cách chạy và kết quả kiểm thử. Khi ghép dự án, chương trình chung gọi các mô-đun ngay từ thư mục thành viên. Cập nhật [tiến độ bàn giao](docs/ke-hoach-trien-khai-chi-tiet.md#tiến-độ-bàn-giao) khi phần của mình đã được duyệt và chạy cùng cả hệ thống.

Ứng dụng đặt vé dùng **React + Vite, TypeScript và CSS**. Frontend gọi **FastAPI** qua `/api`, còn lõi **C++17** xử lý nghiệp vụ. Xem [cách chạy frontend](Khoa/src/frontend/README.md) và [cách chạy backend](src/backend/README.md).

## Chạy local

### 1. Cài công cụ

Dùng Linux, macOS hoặc WSL. Trên Windows, chạy các lệnh trong Ubuntu qua WSL vì tập lệnh dùng `fcntl`.

Dùng Python từ 3.11 và Node.js dòng 22 từ 22.13 trở lên. npm đi kèm Node.js. Cài thêm trình biên dịch C++17, Make và CMake.

**Ubuntu 24.04 hoặc Ubuntu 24.04 trên WSL**

```bash
sudo apt update
sudo apt install git curl python3 build-essential cmake
curl -LsSf https://astral.sh/uv/install.sh | sh
export PATH="$HOME/.local/bin:$PATH"
curl -fsSL https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.3/install.sh | bash
export NVM_DIR="$HOME/.nvm"
. "$NVM_DIR/nvm.sh"
nvm install 22
```

**macOS với Homebrew**

```bash
xcode-select --install
```

Sau khi cài bộ công cụ dòng lệnh của Xcode, chạy lệnh sau.

```bash
brew install git python uv node@22 cmake
export PATH="$(brew --prefix node@22)/bin:$PATH"
```

Thêm dòng `export PATH` của Node.js vào `~/.zshrc` nếu dùng Zsh để terminal mới cũng tìm được Node.js.

### 2. Tải mã và chuẩn bị

```bash
git clone https://github.com/duckhoa206/dsa-final-project.git
cd dsa-final-project
npm run setup
```

Lần đầu cần mạng để tải thư viện và gói npm. Lệnh biên dịch lõi C++ và chuẩn bị môi trường Python, web, slide. Nếu app có `package-lock.json`, lệnh cài luôn gói của app.

### 3. Mở web và slide

```bash
npm run demo
```

- Web mặc định ở <http://127.0.0.1:5174>.
- Slide mặc định ở <http://127.0.0.1:5180>.

Mở hai địa chỉ ở dòng cuối khi lệnh khởi động xong. Giữ terminal mở khi sử dụng. Nhấn **Ctrl+C** để dừng các dịch vụ.

Sau khi `git pull`, chạy lại `npm run setup` rồi `npm run demo`. Lệnh setup dùng lại gói npm đã cài nếu `package-lock.json` giữ nguyên. Nếu chạy thẳng `npm run demo`, lệnh tự chuẩn bị phần web và slide còn thiếu.

### Đổi cổng

Nếu cổng ưu tiên đang bận, lệnh tự chọn cổng trống. Có thể đặt một hoặc nhiều biến môi trường trước lệnh.

```bash
TICKETING_WEB_PORT=3000 TICKETING_SLIDE_PORT=3001 npm run demo
```

| Biến | Dịch vụ | Cổng ưu tiên |
| --- | --- | --- |
| `TICKETING_WEB_PORT` | Web | 5174 |
| `TICKETING_SLIDE_PORT` | Slide | 5180 |
| `TICKETING_API_PORT` | FastAPI | 8000 |
| `TICKETING_CROW_PORT` | Crow | 8080 |
| `TICKETING_APP_PORT` | Expo | 8081 |

### Lỗi thường gặp

- **Báo thiếu lệnh hoặc sai phiên bản.** Kiểm tra `python3 --version`, `node --version`, `npm --version` và `uv --version` trong terminal đang dùng. Nạp lại cấu hình Node.js hoặc `PATH` ở bước 1 nếu cần. Nếu thiếu CMake, uv sẽ tải CMake khi chạy.
- **Không tải được thư viện.** Kiểm tra mạng và dung lượng ổ đĩa rồi chạy lại `npm run setup`.
- **Báo một phiên cùng loại đang chạy.** Nhấn **Ctrl+C** ở terminal của phiên đang mở rồi chạy lại.
- **Địa chỉ mặc định mở nhầm trang.** Dùng địa chỉ web và slide mà terminal in ra.

### Chạy trên iPhone

1. Cài **Expo Go** trên iPhone. Kết nối điện thoại và máy tính vào cùng Wi-Fi.
2. Đăng nhập cùng một tài khoản Expo trên điện thoại và máy tính. Sau bước setup, chạy `npx expo login` trong `Khoa/src/mobile`.
3. Từ gốc repo, chạy `npm run app`. Lệnh mở web, slide và Expo. Quét mã QR hiện trong terminal bằng iPhone. Nhấn **Ctrl+C** để dừng.

Nếu UFW đang chạy và iPhone không kết nối được, terminal in lệnh mở cổng Expo cho mạng con hiện tại. Chạy lệnh đó trên máy tính nếu cần. Nếu Wi-Fi chặn các thiết bị kết nối với nhau, thử phát Wi-Fi từ điện thoại rồi cho máy tính kết nối.

### Dữ liệu và cấu hình tùy chọn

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
| [`presentation/`](presentation/) | Slide báo cáo chạy trên Vite. |
| [`Khoa/src/mobile/`](Khoa/src/mobile/) | Ứng dụng đặt vé trên iPhone chạy bằng Expo. |
| [`tests/`](tests/README.md)                         | Kiểm thử tích hợp và dữ liệu mẫu dùng chung.                                                                      |
| [`benchmarks/`](benchmarks/README.md)               | Bộ sinh dữ liệu, quy trình đo và tóm tắt dùng chung.                                                              |
