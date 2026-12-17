# Dữ liệu nhập SQLite

- `matches.json` chứa kết quả và ngày theo giờ sân. Dữ liệu [OpenFootball World Cup 2026](https://github.com/openfootball/worldcup.json/blob/master/2026/worldcup.json) phát hành theo CC0. Mã trận vòng bảng và tên sân được đối chiếu với [Fixture Download](https://fixturedownload.com/results/fifa-world-cup-2026). Bảng kết quả có thể tra lại trên [FIFA](https://www.fifa.com/en/articles/match-schedule-fixtures-results-teams-stadiums).
- `teams.json` và `players.json` dựa trên [danh sách đăng ký FIFA, bản 19/07/2026](https://fdp.fifa.org/assetspublic/ce281/pdf/SquadLists-English.pdf). Dùng bản cuối làm trạng thái tại mốc đó. `registered` nghĩa là có tên trong danh sách FIFA, còn `caps` và `international_goals` là số liệu trong tài liệu đội hình. Tên hiển thị của các cầu thủ trong bảng thống kê theo cách viết của bảng nguồn.
- `stadiums.json` lưu tên và nơi tổ chức của 16 sân. Sơ đồ MetLife và 15 ghế xuất phát từ thư mục asset frontend.
- `metrics.json` lưu sáu bảng FIFA kèm link nguồn theo từng chỉ số. Đây là các nhóm dẫn đầu với phạm vi như giao diện đã có.
- `photos.json` lưu ghi công cho ảnh từ Wikimedia Commons, gồm đường dẫn tệp đã thu nhỏ, trang gốc, tác giả và giấy phép. Các ảnh làm mẫu nằm trong `photos/`. API trả `default.png` cho hồ sơ thiếu ảnh. Danh sách cầu thủ này có thể lấy bằng truy vấn `LEFT JOIN` trong [bài thực hành SQLite](../../../docs/thuc-hanh-sqlite-worldcup.md#4-xem-đội-hình-và-nguồn-ảnh).

Đợt nhập này có 16 ảnh local đã đối chiếu giấy phép. 1.232 hồ sơ còn dùng ảnh mặc định vì chưa xác minh được ảnh phù hợp hoặc chưa tải được ảnh từ nguồn.
