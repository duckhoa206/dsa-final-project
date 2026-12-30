/*
Tác giả: Phạm Đức Khoa
Id: 24149170
Lần truy cập cuối: 30/12/2026
Nội dung: Lời nói từng bước cho cột ghi chú. Mỗi dòng ứng với một bước cùng thứ tự trong plan.ts.
*/
export const notes: string[][] = [
  // 1 · Bìa
  ['Chào thầy và các bạn. Nhóm 06 xin trình bày đồ án hệ thống quản lý đặt vé sự kiện thể thao. Trang web và app iPhone trên màn hình dùng chung một lõi C++ do nhóm tự viết.'],
  // 2 · Bài toán
  ['Khách giữ vé trong một khoảng thời gian. Lượt đang giữ có thể được xác nhận, bị hủy hoặc hết hạn. Khu hết vé thì khách vào hàng chờ, và có thể bỏ chờ.',
    'Ở mỗi khu, còn trống cộng đang giữ cộng đã xác nhận luôn bằng sức chứa. Mọi thao tác đều phải giữ đúng điều này.',
    'Từ đó có bốn yêu cầu. R1, tra lượt theo mã. R2, tìm lượt hết hạn sớm nhất. R3, hủy một lượt bất kỳ. R4, cấp vé theo thứ tự chờ của từng khu. Nhóm phân tích trước rồi mới chọn cấu trúc.'],
  // 3 · Phân tích
  ['Nhóm hỏi hai câu đầu: có cần thứ tự không, và truy cập bằng khóa gì. R1 chỉ cần mã. R2 cần hạn nhỏ nhất. R3 chạm vị trí bất kỳ. R4 cần thứ tự đến.',
    'Hai câu sau là trường hợp xấu nhất và điều kiện thực tế. Lịch sử chỉ dài thêm nên R1 không thể quét. R2 bị hỏi liên tục nên phải ổn định.',
    'Kết quả: R1 dùng bảng băm, R2 dùng min-heap, R3 dùng heap có chỉ mục vị trí, R4 dùng hàng chờ riêng từng khu. Cột cuối là phương án đã loại. Sau đây là từng cấu trúc.'],
  // 4 · Bảng băm
  ['Bảng có 16 ô. Mã 1, 14 và 27 cùng băm vào ô 12. Tra mã 14, đi qua hai nút là thấy. Tra mã 27, cũng qua hai nút thì hết chuỗi, kết luận không có. Các ô khác không bị đụng tới.',
    'Khi số mã vượt ba phần tư số ô, bảng tăng từ 16 lên 32 ô và băm lại. Mã 14 tách sang ô 28, nên lần tra sau chỉ qua một nút.',
    'Vì vậy tra mã có kỳ vọng O(1). Xấu nhất là O(n), khi mọi mã dồn vào một ô. Lần mở rộng bảng cũng tốn O(n).'],
  // 5 · Heap
  ['Mỗi nút lưu cặp hạn và mã. Đỉnh luôn là lượt hết hạn sớm nhất, xem mất O(1). Mã 1 và 3 cùng hạn thì mã nhỏ đứng trước.',
    'Muốn hủy mã 3 ở giữa cây, chỉ mục cho biết ngay nó ở vị trí 1. Nhóm đổi nó với phần tử cuối, bỏ ra, rồi vun lại. Chi phí là O(log H), với H là số lượt đang giữ.',
    'Khi đồng hồ tới phút 8, heap lấy lần lượt mã 1, mã 4 rồi mã 7. Mã 6 đến phút 9 mới hết hạn nên dừng ở đó. Chỉ những lượt tới hạn mới bị lấy ra, mỗi lần tốn O(log H).'],
  // 6 · Hàng chờ
  ['Mỗi khu có hàng chờ riêng. Khu A có mã 2 đến trước mã 5. Khu B có mã 4. Vé trống ở khu nào thì cấp cho khu đó.',
    'Bây giờ hủy mã 1 ở khu A. Mã 2 đứng đầu nên nhận vé ngay và giữ nguyên mã cũ. Mã 5 lên đầu hàng. Khu B không thay đổi gì.',
    'Người đứng giữa cũng có thể bỏ chờ. Mã 6 rời hàng với kỳ vọng O(1) nhờ chỉ mục theo mã. Mã 5 vẫn trước mã 7.'],
  // 7 · Xung đột
  ['R3 và R2 kéo về hai phía. Heap biết ai hết hạn trước nhưng không tìm được theo mã. Bảng băm tìm được mã nhưng không biết thứ tự hạn. Hủy một lượt phải đụng cả hai.',
    'Nhóm đo hai cách trên 100.000 bản ghi, hủy một nửa số lượt đang giữ. Gỡ ngay mất 1.416 micro giây. Xóa lười chỉ mất 855, nhưng lần xem hạn kế tiếp phải dọn 5.000 mục cũ, tốn 673 micro giây.',
    'Nhóm chọn gỡ ngay vì hệ thống xem hạn liên tục. Cái giá là đợt hủy chậm hơn và chỉ mục vị trí luôn phải khớp với heap.'],
  // 8 · Kiến trúc
  ['Hệ thống có ba tầng: giao diện, lõi C++ và lưu trữ. Hãy theo một lệnh hủy mã 2 từ trên xuống.',
    'Vào lõi, bảng băm tìm ra lượt theo mã. Heap gỡ hạn của lượt đó. Vé vừa trống nên hàng chờ của khu cấp ngay cho người đứng đầu. Cả ba bước đều chạy trong bộ nhớ.',
    'Cuối cùng trạng thái mới được ghi ra tệp JSON. Tầng này chỉ nạp và ghi, không trả lời R1 đến R4.'],
  // 9 · Demo 1
  ['Đây là web thật, quay với lõi C++ thật. Đồng hồ được tăng tốc, 5 phút còn 30 giây. Bên phải là ba cấu trúc, lúc này đều trống. Trước hết, mình chọn trận có bán vé.',
    'Chọn một vé khu 124. Hệ thống cấp mã 1. Bảng băm có thêm mã, heap có thêm hạn.',
    'Bấm xác nhận, khung báo thành công hiện ra. Heap bỏ hạn của mã 1, còn bảng băm vẫn giữ bản ghi.',
    'Bây giờ tra lại mã 1. Hàm băm chỉ thẳng tới ô 12, lấy ra bản ghi và hiện đúng khu 124.',
    'Thử mã 999999, một mã không có. Ô 10 trống nên hệ thống báo không tìm thấy.'],
  // 10 · Demo 2
  ['Khu 113 chỉ có một vé và An, mã 2, đang giữ. Dũng giữ mã 1 ở khu khác. Bình thấy hết vé nên đăng ký chờ, nhận mã 3. Chi vào sau với mã 4.',
    'Trang Tổng quan báo hai người đang chờ. Lượt sắp hết hạn là của Dũng, đúng với đỉnh heap.',
    'An hủy lượt giữ. Mã 2 không nằm ở đỉnh, nhưng heap vẫn gỡ được ngay. Khung báo cho thấy vé đã chuyển cho mã 3, là Bình.',
    'Bên máy Bình, thông báo đã có vé, vẫn là mã 3. Bình rời hàng chờ và có hạn trong heap.',
    'Bình không xác nhận, đồng hồ chạy về 0. Heap lấy lượt của Bình ra khỏi đỉnh. Vé chuyển cho Chi, người kế tiếp trong hàng.',
    'Tra lại mã 2 của An, vẫn thấy trạng thái đã hủy. Lịch sử còn nguyên.'],
  // 11 · Số liệu
  ['Mỗi phép đo chạy 2.000 truy vấn, lấy trung vị 7 lần. Với 100.000 bản ghi, quét mất 781 mili giây, bảng băm chỉ 0,42. Nhanh hơn khoảng 1.860 lần.',
    'Với lượt sắp hết hạn, dữ liệu tăng gấp 10 thì quét chậm đi gần 9 lần, còn heap gần như không đổi. Trục dùng thang log. Hai phép đo chạy trên hai máy nên không so chéo.',
    'Về tính đúng, cả 7 ca kiểm thử đều đạt. Trong đó có 50.000 bước ngẫu nhiên, kết quả khớp với mô hình tham chiếu.'],
  // 12 · Kết luận
  [`Huy: Nếu cần tra theo khoảng mã, nhóm sẽ chuyển sang cây cân bằng.
Thiện: Nếu hủy nhiều mà ít xem hạn, xóa lười có lợi hơn.
Khoa: Hiện mọi lượt đều giữ 5 phút, nên hàng đợi cũng đủ. Heap có ích khi thời lượng giữ khác nhau.`],
  // 13 · Cảm ơn
  ['Nhóm em cảm ơn thầy và các bạn đã lắng nghe. Mời thầy và các bạn đặt câu hỏi.'],
]
