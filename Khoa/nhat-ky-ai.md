# Nhật ký sử dụng AI của Khoa

| Ngày | Công cụ | Mục đích và phần bị ảnh hưởng | Cách kiểm chứng |
| --- | --- | --- | --- |
| 15/12/2026 | Codex | B01–B02 và MC2 xem hạn. Hoàn thiện heap theo dõi hạn, thêm test bất biến, target CMake và phép đo đối chiếu quét tuyến tính. | Build lõi, chạy 4 ca CTest gồm giữ vé trực tiếp và lưu/nạp qua mô-đun thật. Test heap đối chiếu 5.000 thao tác với `std::set`. Benchmark xác nhận hai cách trả cùng cặp hạn và mã trước khi tính giờ. |

Bàn giao cho Châu Kim Huy (A) qua commit. Lệnh chạy và kết quả nằm trong [test của B](tests/README.md) và [đo MC2](do-hieu-nang/README.md). Dữ liệu benchmark là giả lập. Kiểm thử tiến đồng hồ và cấp lại vé còn chờ ghép.
