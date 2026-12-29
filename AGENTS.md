# Hướng dẫn đóng góp cho dự án

Đồ án nhóm DASA230179 mô phỏng giữ vé có thời hạn cho trận chung kết thể thao. Mỗi khu có sức chứa và hàng chờ riêng, phục vụ theo thứ tự đến. Frontend dùng React + Vite, TypeScript (`.tsx`) và CSS. FastAPI nhận request từ web qua `/api` và chuyển tới lõi C++17 được build bằng CMake.

## Bắt đầu

1. Đọc [README](README.md), [đề cương](docs/de-cuong-bao-cao.md) và phần việc liên quan trong [kế hoạch triển khai](docs/ke-hoach-trien-khai-chi-tiet.md). Tra phân công, mốc và trạng thái bàn giao trong kế hoạch.
2. Kiểm tra `git status --short`, mã và test liên quan. Đọc hướng dẫn module trước khi sửa. Đối chiếu kiểu dữ liệu, chữ ký, API và mã lỗi với [quy ước tích hợp](docs/quy-uoc-tich-hop.md).
3. Ghi mã việc, kết quả cần thấy, người phụ trách, phạm vi file, phần phụ thuộc, người duyệt và tiêu chí nghiệm thu. Nếu một phần phụ thuộc chưa sẵn sàng, làm phần độc lập hoặc kiểm bằng fixture theo hợp đồng chung.

## Sơ đồ repo và trách nhiệm

| Khu vực | Phạm vi |
| --- | --- |
| [`src/backend/`](src/backend/AGENTS.md) | Mô hình, bộ điều phối và HTTP dùng chung. CMake ở gốc ghép mã từ các workspace thành viên. |
| [`Khoa/src/frontend/`](Khoa/src/frontend/AGENTS.md) | React, sơ đồ khu, biểu mẫu giữ chỗ và giao tiếp HTTP. |
| [`Khoa/src/mobile/`](Khoa/src/mobile/AGENTS.md) | App iPhone chạy bằng Expo, dùng chung API với web. |
| [`presentation/`](presentation/AGENTS.md) | Slide báo cáo chạy trên Vite. |
| [Huy](Huy/README.md), [Khoa](Khoa/README.md), [Thiện](Thiện/README.md), [Quân](Quân/README.md) | Theo thứ tự, tra mã và lưu/nạp, theo dõi hạn và frontend, nghiệp vụ vé, hàng chờ và CLI. Đặt mã C++ và test riêng trong `src/backend/` và `tests/` của workspace tương ứng. |
| [`tests/`](tests/README.md), [`benchmarks/`](benchmarks/README.md) | Test qua nhiều module, fixture chung và quy ước đo hiệu năng. |

Giữ thay đổi đang có của đồng đội. Khi nhiều người cùng làm, chỉ định một người sửa mỗi file chung dễ xung đột như hợp đồng, entrypoint, cấu hình build hoặc lockfile. Khoa là đầu mối ghép bộ điều phối, HTTP và build chung cho luồng giữ vé trực tiếp. Khi hợp đồng thay đổi, phối hợp với người triển khai và người gọi, rồi cập nhật hợp đồng, fixture, mã gọi và test liên quan trong cùng đợt ghép.

## Quy ước chung

- UI và CLI nhận thao tác và hiển thị kết quả. Lõi DSA xử lý nghiệp vụ. Tầng lưu trữ đọc và ghi JSON, lõi dựng lại các chỉ mục khi nạp. Phân tích đánh đổi và tự cài ít nhất hai cấu trúc dữ liệu cốt lõi.
- Tệp và hàm C++ dùng `snake_case`, kiểu dùng `PascalCase`, tệp test dùng `test_*.cpp`. Đặt fixture nhỏ dùng chung trong `tests/` và giữ kết quả mong đợi nhất quán giữa các tầng.
- Bám yêu cầu R1–R4 và các ca biên trong [kế hoạch kiểm thử](docs/ke-hoach-trien-khai-chi-tiet.md#5-kế-hoạch-kiểm-thử). Dùng đồng hồ giả lập cho ca hết hạn. Khi đo MC1 và MC2, so với quét tuyến tính ở 10.000 và 100.000 bản ghi giả lập.

## Kiểm tra và bàn giao

- Chạy lệnh build và CTest theo [README backend](src/backend/README.md#chạy-mốc-giữ-vé-trực-tiếp), hoặc build giao diện theo [README frontend](Khoa/src/frontend/README.md#chạy-lần-đầu), tùy phần thay đổi. Khi ghép, chạy lại ca bị ảnh hưởng trên cây mã đã ghép. Với thay đổi HTTP, thử một ca thành công và một ca lỗi qua luồng thật.
- Ghi mã việc, commit hoặc phiên bản nếu có, file chính, lệnh và kết quả thực tế, phần đã chạy bằng fixture, phần đã chạy qua backend, phần chưa kiểm và người nhận. Đặt lệnh tái hiện trong README của module.
- Viết tiêu đề commit ngắn, bắt đầu bằng động từ. PR nêu mã yêu cầu, thay đổi nghiệp vụ hoặc thiết kế và test đã chạy. Mỗi thành viên tự viết D1 và phần biện minh thiết kế trong D3. Khi dùng AI, ghi công cụ, mục đích, phần bị ảnh hưởng và cách kiểm chứng vào nhật ký cá nhân.

## Git

- Khi người dùng duyệt đợt sửa repo, chạy các kiểm tra liên quan, commit phần đã duyệt và push trực tiếp lên `main` trong cùng đợt. Nếu người dùng yêu cầu giữ local, dừng trước bước push.
- Giữ thay đổi của đồng đội. Khi có xung đột, đối chiếu ý định và test của cả hai phía rồi chạy lại các ca bị ảnh hưởng. Tránh `git reset`, `git clean` và force-push.
- Sau khi push, xác nhận SHA của `main` trên remote trước khi bàn giao. Deploy và tạo tài nguyên mới cần yêu cầu riêng.
