# Kiểm thử tích hợp

[Trang chính](../README.md) · [Mã dùng chung](../src/backend/README.md) · [Kế hoạch kiểm thử](../docs/ke-hoach-trien-khai-chi-tiet.md)

Đặt các ca chạy qua nhiều mô-đun và dữ liệu mẫu nhỏ dùng chung tại đây. D chuẩn bị kịch bản tích hợp hai khu, các thành viên liên quan đối chiếu kết quả mong đợi.

`scripts/demo.py --test-fe` nạp [thống kê FIFA mẫu](fixtures/fifa_players.py) vào SQLite tạm để kiểm tra trang Thống kê cầu thủ và Lịch thi đấu. Bộ mẫu gồm 16 cầu thủ hư cấu ở bốn vị trí, đủ bốn mức số phút thi đấu, và hai đội.

| Những phần phối hợp | Ca cần có |
| --- | --- |
| A, B và D | Lưu rồi nạp lại vẫn tra được mã cũ, xem đúng lượt gần hạn và giữ nguyên thứ tự chờ. |
| B, C và D | Hai khu cùng hết hạn. Mỗi vé được nhả và cấp lại đúng một lần ở đúng khu. |
| A, B và C | Hủy xong vẫn tra được mã cũ. Lượt đã hủy không còn là lượt gần hạn và hạn cũ không nhả thêm vé. |
| Cả nhóm | Kiểm tra bất biến ở lõi C++, rồi chạy luồng chọn khu, giữ, xác nhận và hủy qua HTTP và frontend. |

Test riêng đặt trong [Huy/tests/](../Huy/tests/README.md), [Khoa/tests/](../Khoa/tests/README.md), [Thiện/tests/](../Thiện/tests/README.md) và [Quân/tests/](../Quân/tests/README.md). Tệp kiểm thử C++ dùng tên `test_*.cpp`. Ca kiểm tra 2D/3D nằm trong [kế hoạch frontend](../docs/ke-hoach-frontend.md).

## Ca hàng chờ và cấp lại

`test_waitlist_release` dùng [waitlist_fixture.json](waitlist_fixture.json): `cancel(1)` cấp lại mã 2 cùng khu A; `cancel(2)` không nhả vé; `advance_clock(9)` hết hạn mã 1 và cấp lại mã 2 với hạn phút 14.

## Ca giữ vé trực tiếp

`test_direct_hold` kiểm tra luồng tạo lượt với hai khu, số vé sau khi giữ, thứ tự ưu tiên lỗi, tra mã và chọn lượt gần hạn khi trùng hạn. Chạy qua CTest theo [README backend](../src/backend/README.md#chạy-mốc-giữ-vé-trực-tiếp). [Fixture giữ vé](direct_hold_fixture.json) dùng để đối chiếu phản hồi HTTP và chạy giao diện ở chế độ **Dữ liệu mẫu**.

## Đối chiếu đề bài trên bản tích hợp local

Đợt ghép R1–R4 do Khoa phụ trách, dùng `1715932` làm mốc upstream. Huy kiểm phần tra mã và lưu/nạp, Thiện kiểm chuyển trạng thái, Quân kiểm hàng chờ và CLI. [Điều kiện chấm](../docs/Yêu%20Cầu%20Đề%20Tài%20DSA.docx).

| Yêu cầu | Bằng chứng đã kiểm |
| --- | --- |
| MC1/R1 · Tra đúng mã | Tra lượt đang giữ, đã hủy, đã xác nhận hoặc không tồn tại qua HTTP. Bản ghi vẫn truy xuất được sau khi khởi động lại. |
| MC2/R2 · Lấy hạn sớm nhất | Heap toàn hệ thống phân định trùng hạn bằng mã nhỏ hơn. Kiểm heap rỗng, tiến đúng hạn, nhảy tới mốc đích, lặp cùng mốc và từ chối mốc lùi. |
| R3 · Hủy và nhả vé | Hủy lượt chờ không nhả vé. Hủy lặp bị từ chối. Lượt đã hủy vẫn tra được và bị gỡ khỏi heap. |
| R4 · Xếp chờ và cấp lại | Khu đầy mới nhận xếp chờ. Hủy hoặc hết hạn cấp lại đúng người đầu hàng cùng khu, giữ nguyên mã. Khi nhảy tới phút 9, hạn mới là phút 14. |
| Hai cấu trúc tự cài và kiến trúc ba tầng | R1 dùng bảng băm của Huy. R2 dùng heap nhị phân của Khoa. CLI và HTTP gọi cùng `TicketService`. Snapshot JSON và SQLite chỉ cấp dữ liệu cho phần tiếp nhận tương ứng. |
| Benchmark và xung đột MC2–R3 | Chạy lại benchmark [MC1](../Huy/do-hieu-nang/README.md) và [MC2](../Khoa/do-hieu-nang/README.md) ở 10.000 và 100.000 bản ghi, có đối chứng quét tuyến tính. Lõi giữ lịch sử trong bảng băm và gỡ mã khỏi heap khi hủy. |

CTest đạt 6/6. Cùng kịch bản đã được kiểm qua Vite → FastAPI → Crow với dữ liệu riêng, gồm lỗi ghi snapshot, hai yêu cầu đồng thời trên một ghế và khôi phục sau khi chạy lại Crow. [Lệnh chạy lại HTTP và CLI](../src/backend/README.md#kiểm-tra-r1r4-qua-api-và-cli).

Đo lại bằng GCC 15.2 bản Release trên Linux. Bảng ghi trung vị của 7 lô, mỗi lô có 2.000 truy vấn. Mỗi cặp đối chiếu dùng cùng dữ liệu giả lập. Phép đo chạy trực tiếp trên cấu trúc của lõi.

| Bản ghi | MC1 bảng băm / quét (ms) | MC2 heap / quét (ms) |
| ---: | ---: | ---: |
| 10.000 | 0,0336 / 4,0727 | 0,0015 / 0,7907 |
| 100.000 | 0,1376 / 198,3950 | 0,0017 / 7,3024 |

Báo cáo Word còn mô tả CSV và cần cập nhật theo JSON đang dùng. Bản test riêng `Thiện/tests/test_c.cpp` dùng mô hình thử nghiệm chưa khớp các kiểu trong lõi chung. [Benchmark hủy](../Thiện/so-sanh-khi-huy/README.md) đã chạy trên bảng băm và heap của lõi. Kiểm thử tích hợp sử dụng `test_waitlist_release`. Hồ sơ nộp còn cần đối chiếu minh chứng D1, phần biện minh cá nhân trong D3, nhật ký debug và AI-audit, D6–D7, xác nhận quy mô đo với giảng viên và gói D9.
