# Hệ thống đặt vé sự kiện thể thao

Đồ án nhóm 06 của học phần **Cấu trúc dữ liệu và Giải thuật (DASA230179)**. Hệ thống mô phỏng một trận chung kết với hai khu khán đài. Mỗi khu có sức chứa và danh sách chờ riêng. Khi vé được nhả vì hủy hoặc hết hạn, hệ thống cấp lại cho người chờ lâu nhất của khu đó.

Ứng dụng đặt vé dùng **React + Vite, TypeScript và CSS**. Frontend gọi **FastAPI** qua `/api`, còn lõi **C++17** xử lý nghiệp vụ. Xem [cách chạy frontend](Khoa/src/frontend/README.md) và [cách chạy backend](src/backend/README.md).

## Chạy local

### 1. Cài công cụ

Chỉ cần **Node.js 22** (từ 22.13) và **uv**, chạy thẳng trên Windows, macOS và Linux. Python và trình biên dịch C++ còn thiếu sẽ được tải ở bước 2.

**Windows 10/11.** Mở Command Prompt, không cần WSL hay Visual Studio.

```bat
winget install OpenJS.NodeJS.22
winget install astral-sh.uv
```

**macOS** với Homebrew.

```bash
brew install node@22 uv
brew link --force node@22
```

**Linux**

```bash
curl -LsSf https://astral.sh/uv/install.sh | sh
curl -fsSL https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.3/install.sh | bash
. ~/.nvm/nvm.sh
nvm install 22
```

Cài xong, đóng terminal rồi mở lại để máy nhận lệnh mới.

### 2. Cài thư viện

Mở terminal ở thư mục gốc của dự án. Bước này **chỉ làm một lần**, cần mạng và mất vài phút.

```bash
npm run setup
```

Lệnh tải thư viện, biên dịch lõi C++ và cài gói cho web, slide, app.

### 3. Chạy demo

Mỗi lần muốn mở lại, chỉ chạy lệnh này. Lệnh mở thẳng các dịch vụ, không tải và không cài gì.

```bash
npm run demo
```

Khi xong, terminal liệt kê các địa chỉ.

| Dịch vụ | Địa chỉ mặc định |
| --- | --- |
| **Web đặt vé** | [http://127.0.0.1:5174](http://127.0.0.1:5174) |
| Slide | [http://127.0.0.1:5180](http://127.0.0.1:5180) |
| API (FastAPI) | [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs) |
| Lõi C++ (Crow) | [http://127.0.0.1:8080/api/sections](http://127.0.0.1:8080/api/sections) |

Giữ terminal mở khi sử dụng, nhấn **Ctrl+C** để dừng tất cả. Nếu mã C++ hoặc danh sách thư viện thay đổi, terminal sẽ nhắc chạy lại `npm run setup`.

### Đổi cổng

Nếu cổng ưu tiên đang bận, lệnh tự chọn cổng trống. Có thể đặt một hoặc nhiều biến môi trường trước lệnh.

```bash
TICKETING_WEB_PORT=3000 TICKETING_SLIDE_PORT=3001 npm run demo
```

Trên Windows, đặt biến bằng `set` trong Command Prompt trước khi chạy.

```bat
set TICKETING_WEB_PORT=3000
npm run demo
```

| Biến                    | Dịch vụ | Cổng ưu tiên |
| ------------------------ | --------- | --------------- |
| `TICKETING_WEB_PORT`   | Web       | 5174            |
| `TICKETING_SLIDE_PORT` | Slide     | 5180            |
| `TICKETING_API_PORT`   | FastAPI   | 8000            |
| `TICKETING_CROW_PORT`  | Crow      | 8080            |
| `TICKETING_APP_PORT`   | Expo      | 8081            |

### Lỗi thường gặp

- **Báo thiếu lệnh hoặc sai phiên bản.** Mở terminal mới rồi kiểm tra `node --version` và `uv --version`. Nếu vẫn thiếu, làm lại bước 1.
- **PowerShell báo không được chạy script.** Dùng Command Prompt, hoặc gõ `npm.cmd run demo`.
- **Không tải được thư viện.** Kiểm tra mạng và dung lượng ổ đĩa rồi chạy lại `npm run setup`.
- **Báo một phiên cùng loại đang chạy.** Nhấn **Ctrl+C** ở terminal của phiên đang mở rồi chạy lại.
- **Địa chỉ mặc định mở nhầm trang.** Dùng địa chỉ web và slide mà terminal in ra.

### Chạy trên iPhone

1. Cài **Expo Go** trên iPhone. Kết nối điện thoại và máy tính vào cùng Wi-Fi.
2. Đăng nhập cùng một tài khoản Expo trên điện thoại và máy tính. Sau bước cài thư viện, chạy `npx expo login` trong `Khoa/src/mobile`.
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
| [`src/backend/`](src/backend/README.md)             | Mô hình C++ dùng chung, bộ điều phối và lớp HTTP.                                                                 |
| [`Khoa/src/frontend/`](Khoa/src/frontend/README.md) | Ứng dụng React + Vite cho người đặt vé, gồm kế hoạch 2D và 3D.                                                  |
| [`presentation/`](presentation/)                    | Slide báo cáo chạy trên Vite.                                                                                          |
| [`Khoa/src/mobile/`](Khoa/src/mobile/)              | Ứng dụng đặt vé trên iPhone chạy bằng Expo.                                                                        |
