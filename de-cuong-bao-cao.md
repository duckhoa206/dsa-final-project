# Đề cương báo cáo đề tài đặt vé chung kết thể thao

**Học phần** · Cấu trúc Dữ liệu và Giải thuật (DASA230179)

Bản làm việc cho D2 và D3. Nhóm chốt mô hình nghiệp vụ sau khi mỗi thành viên hoàn thành D1. Các phương án kỹ thuật trong phần D3 là ứng viên để từng người phân tích và kiểm chứng.

## D2 — Yêu cầu và bài toán

### Người dùng và dữ liệu

Nhân viên điều phối cần tìm lượt giữ theo mã và biết lượt nào đến hạn tiếp theo. Khách dùng mã giả lập để yêu cầu giữ chỗ hoặc đăng ký chờ. Mỗi khu khán đài của trận chung kết có mã, tên và số vé nguyên dương.

| Bản ghi                | Trường dữ liệu tối thiểu                                                                |
| ----------------------- | --------------------------------------------------------------------------------------------- |
| Khu khán đài         | Mã khu, tên khu, sức chứa                                                                 |
| Lượt giữ             | Mã duy nhất, mã khu, mã khách, phút tạo, phút hết hạn, trạng thái                 |
| Lượt chờ             | Mã khu, mã khách, số thứ tự đăng ký tăng dần                                       |
| Trạng thái mô phỏng | Phút hiện tại, thời lượng giữ dương, mã giữ kế tiếp, số thứ tự chờ kế tiếp |

Lượt giữ có bốn trạng thái. Tạo lượt mới ở trạng thái `HELD`. Một lượt `HELD` có thể chuyển sang `CONFIRMED`, `CANCELLED` hoặc `EXPIRED`. Ba trạng thái sau là trạng thái kết thúc của lượt. Lịch sử giữ nguyên mã để R1 tra được cả sau khi kết thúc.

### Yêu cầu và tiêu chí nghiệm thu

| Mã                                     | Đầu vào                                                                             | Kết quả nghiệm thu                                                                                                                                                                                                                  |
| --------------------------------------- | -------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1 / MC1 · Tra lượt giữ             | Mã giữ chỗ                                                                          | Trả đúng bản ghi với trạng thái hiện tại, hoặc báo mã không tồn tại. Kết quả phản ánh lần cập nhật vừa hoàn tất.                                                                                              |
| R2 / MC2 · Lượt hết hạn sớm nhất | Không cần mã khu                                                                    | Trả lượt `HELD` có hạn gần nhất trên cả hai khu, hòa thì lấy mã giữ nhỏ hơn. Trả rỗng khi đã hết lượt đang giữ. Cùng quy tắc được dùng để xử lý lặp các lượt đến hạn khi tiến đồng hồ. |
| R3 · Hủy theo mã                     | Mã giữ chỗ                                                                          | Chỉ lượt `HELD` được chuyển sang `CANCELLED` và giải phóng một chỗ. Mã sai hoặc đã kết thúc không làm đổi trạng thái. Kết quả cho biết lượt vừa cấp lại, nếu có.                                 |
| R4 · Chờ và cấp lại theo khu       | Mã khu và mã khách để đăng ký chờ. Có chỗ trống là tín hiệu cấp lại. | Khi khu đầy, thêm khách hợp lệ vào cuối danh sách. Khi có chỗ, cấp lượt giữ mới cho người chờ lâu nhất của đúng khu. Mỗi lần giải phóng một chỗ cấp tối đa một lượt mới.                          |

R3 thay đổi quyền giữ chỗ trước hạn và có tác động đến sức chứa. R4 thực thi thứ tự đăng ký trong từng khu. R2 dùng thứ tự theo hạn trên cả hai khu. Nhóm dùng tạo lượt trực tiếp, xác nhận giả lập và tiến đồng hồ để chạy trọn vòng đời.

### Quy tắc thời gian và sức chứa

- `giờ tạo + thời lượng giữ = hạn giữ`. Khi đồng hồ bằng hạn, lượt đã hết hạn và xác nhận bị từ chối.
- Sức chứa của mỗi khu luôn bằng **chỗ trống + lượt đang giữ + lượt đã xác nhận**. Xác nhận giữ nguyên số chỗ đã chiếm. Hủy hoặc hết hạn chỉ nhả chỗ một lần.
- Mỗi khách có tối đa một vị trí trong cả trận ở thời điểm hiện tại, gồm đang chờ, đang giữ hoặc đã xác nhận. Khách có thể yêu cầu lại sau khi lượt cũ bị hủy hoặc hết hạn và sẽ nhận mã mới. Nếu khách đã chờ thì yêu cầu giữ trực tiếp bị từ chối.
- Lệnh tiến giờ chỉ nhận mốc bằng hoặc lớn hơn giờ hiện tại. Tại mốc đích, xử lý các lượt đến hạn theo cặp **(hạn, mã giữ)**. Mỗi lần nhả chỗ cấp ngay một lượt mới nếu có người chờ ở khu đó. Hạn của lượt mới bắt đầu từ **mốc đích** của lệnh tiến giờ, kể cả khi mô phỏng nhảy qua nhiều phút. Lặp lệnh tại cùng mốc không nhả thêm chỗ đã xử lý.
- Mọi lệnh chạy tuần tự. Sau khi một lệnh kết thúc, kết quả tra cứu, sức chứa và danh sách chờ phải nhất quán. Trong mỗi khu, người đã xếp hàng được cấp lượt trước khách mới.

### Cách dữ liệu được sử dụng

| Mã | Phạm vi truy cập                       | Thứ tự và thay đổi                                                                                            |
| --- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| R1  | Một mã trong toàn bộ lịch sử       | Đọc nhiều trong ca vận hành giả lập. Giữ thêm bản ghi khi lượt kết thúc.                             |
| R2  | Tập lượt đang giữ trên cả hai khu | Lấy nhỏ nhất theo hạn liên tục. Tập này đổi khi tạo, xác nhận, hủy hoặc hết hạn.                  |
| R3  | Một mã bất kỳ                        | Lệnh có thể hủy lượt nằm ở bất kỳ vị trí nào trong thứ tự hết hạn.                                |
| R4  | Danh sách của một khu                 | Thêm người mới và phục vụ người đến trước. Hai khu có thể có độ dài danh sách chờ khác nhau. |

**Cặp xung đột R2 × R3.** Sắp xếp theo hạn giúp lấy lượt kế tiếp. Hủy theo mã yêu cầu tìm đúng lượt tại một vị trí bất kỳ, rồi loại ảnh hưởng của nó khỏi thứ tự hết hạn. Nhóm cần biện minh khi nào đáng trả chi phí để đồng bộ ngay và khi nào chấp nhận trì hoãn cập nhật.

## D3 — Đề cương thiết kế và biện minh

### Bảng so sánh theo bảy tiêu chí

Ký hiệu H là số lượt đang giữ, N là tổng số lượt trong lịch sử, k là số kết quả trả về. Trong bảng, n là số phần tử lưu trong từng ứng viên. Khóa của mảng đã sắp xếp hoặc cây là khóa dùng để tổ chức thứ tự. Tra theo một khóa khác cần quét hoặc có chỉ mục phụ.

| Tiêu chí                     | Mảng chưa sắp xếp                           | Mảng sắp xếp                                      | Bảng băm                                      | Heap nhị phân                                                                     | Cây tìm kiếm cân bằng                           | Hàng đợi FIFO                                                                               |
| ------------------------------ | ----------------------------------------------- | ---------------------------------------------------- | ----------------------------------------------- | ----------------------------------------------------------------------------------- | ---------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Tìm theo khóa                | O(n)                                            | O(log n) theo khóa sắp                             | O(1) kỳ vọng                                  | O(n) theo mã nếu thiếu chỉ mục                                                 | O(log n) theo khóa cây                             | O(n)                                                                                           |
| Tìm theo vị trí             | O(1) theo chỉ số                              | O(1) theo chỉ số                                   | O(n) để duyệt thứ tự lưu                  | O(1) theo vị trí nội bộ. Hạng sau đỉnh cần xử lý thêm                    | O(n) nếu thiếu kích thước cây con              | O(1) ở đầu. Các vị trí khác tùy cách cài                                             |
| Thêm / xóa                   | Thêm cuối O(1) dồn tích. Xóa theo mã O(n) | O(n) do dời phần tử                               | O(1) kỳ vọng, tính dồn tích khi có resize | Thêm và lấy đỉnh O(log n) cho thao tác vun. Xóa theo mã cần biết vị trí | O(log n)                                             | O(1) ở hai đầu phù hợp, dồn tích nếu dùng mảng vòng động                          |
| Duyệt có thứ tự theo khóa | Sắp xếp trước                               | O(n)                                                 | Sắp xếp trước                               | Có thể lấy lặp theo ưu tiên, O(n log n)                                       | O(n)                                                 | O(n) theo thứ tự đến                                                                       |
| Truy vấn khoảng / lân cận  | Quét O(n)                                      | O(log n + k) cho khoảng                             | Quét O(n)                                      | Có thể phải quét O(n)                                                           | O(log n + k) cho khoảng                             | Quét O(n)                                                                                     |
| Cực trị                      | O(n)                                            | O(1) khi xem đầu hoặc cuối đúng thứ tự       | O(n)                                            | O(1) khi xem đỉnh của heap cơ bản                                              | O(log n) nếu tìm từ gốc                          | O(1) cho người chờ lâu nhất                                                               |
| Trung bình và xấu nhất     | Tìm tuyến tính trong trường hợp xấu      | Dời phần tử tuyến tính trong trường hợp xấu | Va chạm có thể làm một truy cập O(n)      | Vun qua tối đa O(log n) tầng. Resize mảng cần tính riêng                     | O(log n) khi cơ chế cân bằng bảo đảm độ cao | Mảng vòng có lần resize O(n). Danh sách liên kết thêm và lấy ở đầu phù hợp O(1) |

### Câu hỏi Q1–Q4 cho từng yêu cầu

| Mã | Q1 · Cần thứ tự?                              | Q2 · Khóa và workload?                                                          | Q3 · Trường hợp xấu?                                                                            | Q4 · Yếu tố thực tế?                                                                         |
| --- | ------------------------------------------------- | ---------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| R1  | Chỉ cần tra chính xác theo mã.               | Mã duy nhất, lịch sử tăng theo thời gian, có cả truy vấn trượt.         | Nếu tra chậm khi va chạm tập trung, giới hạn hệ số tải có đủ với cách chọn hàm băm? | So chi phí bộ nhớ và công xây chỉ mục với mảng sắp xếp khi lịch sử ít thay đổi.  |
| R2  | Cực trị theo cặp (hạn, mã).                  | Tập đang giữ H nhỏ hơn hoặc bằng N. Tạo và xóa xen kẽ.                  | Khi nhiều lượt hết hạn hoặc đã hủy đứng đầu, một lần lấy cần làm bao nhiêu việc? | Đo riêng đỉnh rỗng, đỉnh hợp lệ và phiên nhiều lần hủy.                             |
| R3  | Tìm theo mã rồi cập nhật thứ tự hết hạn. | Lượt có thể nằm bất kỳ vị trí nào. Tần khu hủy thay đổi theo phiên. | So xóa ngay và chi phí dồn lại khi xóa lười.                                                 | Tính thêm bộ nhớ chỉ mục vị trí, công cập nhật khi đổi chỗ và độ dễ kiểm thử. |
| R4  | Đến trước phục vụ trước trong từng khu.  | Chọn theo mã khu. Mỗi lần lấy một người từ đầu danh sách.              | Một khu đông có làm chi phí phục vụ một người tăng không?                               | So kích thước hàng, chi phí resize và độ đơn giản của việc xây lại sau nạp.       |

Mỗi người bổ sung ứng viên được chọn và bị loại, phép đo hoặc phản ví dụ, đánh đổi chấp nhận được và điều kiện khiến lựa chọn cần thay đổi. Bảng trên là khung dùng trong buổi phân tích.

### Các phương án cho R2 và R3

- **Mảng quét tuyến tính** làm đối chứng. Tìm lượt sớm nhất cần quét tập H lượt đang giữ. Có thể xóa bằng cách đổi với phần tử cuối nếu có chỉ mục vị trí và mảng không yêu cầu giữ thứ tự.
- **Heap nhị phân kèm chỉ mục vị trí** là ứng viên khi hủy thường xuyên. Heap lưu cặp (hạn, mã), chỉ mục tra mã giữ → vị trí. Mỗi lần đổi chỗ hai phần tử phải cập nhật hai vị trí. Xem đỉnh của heap O(1). Xóa theo mã và vun lại O(log H) với giả định tra/cập nhật vị trí có chi phí kỳ vọng O(1), bỏ qua lần resize. Đánh đổi là chỉ mục thêm O(H) phần tử và một bất biến phải kiểm thử.
- **Heap nhị phân với xóa lười** là ứng viên khi hủy ít. Hủy theo mã đổi trạng thái bản ghi. Khi truy xuất, hệ thống dọn các mục cũ trên đỉnh bằng cách đối chiếu trạng thái. Nếu có s mục cũ đứng trước một mục hợp lệ, việc dọn mất O(s log M) thời gian trên heap, với M là số mục đang lưu vật lý. Đo độ trễ sau một đợt hủy và tỷ lệ mục cũ.
- **Cây cân bằng theo (hạn, mã)** là ứng viên so sánh. Nếu đã tra được hạn từ mã thì có thể xóa theo khóa ghép. Cây hỗ trợ thêm truy vấn khoảng nếu nghiệp vụ thay đổi, với chi phí triển khai và bộ nhớ phải biện minh.

Phương án ưu tiên để nghiên cứu là **bảng băm tự cài cho R1 và heap nhị phân tự cài cho R2**, sau đó chọn cách phối hợp cho R3 dựa trên luật nghiệp vụ và thử nghiệm. R4 cần thao tác FIFO theo khu. Nếu dùng mảng vòng tự cài, kiểm thử thứ tự qua điểm vòng và khi mảng tăng kích thước. Nhóm giải thích phạm vi tự cài theo Mục 6.2 và nêu cấu trúc nào thực sự quyết định hiệu năng.

### Kiến trúc ba tầng và dữ liệu lưu

| Tầng        | Trách nhiệm                                                                                                |
| ------------ | ------------------------------------------------------------------------------------------------------------ |
| Presentation | Đọc lệnh, gọi DSA Core, in mã giữ, trạng thái, mốc hạn và kết quả cấp lại.                    |
| DSA Core     | Giữ trạng thái trong bộ nhớ, thực thi R1–R4, xác nhận, tiến đồng hồ và kiểm soát sức chứa. |
| Persistence  | Đọc và ghi snapshot JSON. Core kiểm tra dữ liệu và dựng lại các chỉ mục từ bản ghi khi nạp.   |

Snapshot lưu cấu hình, đồng hồ, trạng thái từng lượt, thứ tự chờ và các bộ đếm mã kế tiếp. Core tái dựng sức chứa còn lại từ trạng thái lượt giữ và không phụ thuộc thứ tự lưu của bản ghi giữ. Thứ tự chờ được khôi phục theo số thứ tự chờ. Nạp một snapshot hợp lệ phải cho cùng kết quả tra cứu và cùng người được cấp chỗ tiếp theo. Mọi truy vấn R1–R4 chạy trên DSA Core.

### Bằng chứng cần đưa vào D3 và D5

- Bảng Q1–Q4 đã chốt, cấu trúc được chọn, hai cấu trúc cốt lõi tự cài, các phương án bị loại và lý do.
- Test tự động trên bốn yêu cầu. Dùng cùng một chuỗi thao tác cho mô hình tham chiếu đơn giản và bản triển khai, rồi đối chiếu kết quả sau từng bước.
- Benchmark MC1 và MC2 đối chiếu cách quét tuyến tính. Thử nghiệm bổ sung về độ trễ sau một đợt hủy hoặc một kịch bản khác có thể làm phương án đã chọn suy giảm.
- Nhật ký debug, sơ đồ ba tầng và tuyên bố ai sở hữu yêu cầu nào. Phần lập luận của mỗi thành viên phải gắn với một quyết định mà người đó có thể tự giải thích.

[Kế hoạch triển khai chi tiết](ke-hoach-trien-khai-chi-tiet.md) · [Nguồn để đọc theo yêu cầu](tai-lieu-tham-khao.md) · [Quy định chính thức của môn](https://challenge.kmin.edu.vn/#ch00/group-project-requirement-final-v2)
