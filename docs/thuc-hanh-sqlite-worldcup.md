# Thực hành SQLite với World Cup 2026

Trận chung kết diễn ra ở sân nào, và ghế 12 thuộc phân khu nào? Database của dự án lưu những dữ kiện để trả lời. Mở tệp `src/backend/.local/worldcup.sqlite` bằng trình đọc SQLite hoặc dùng Python có sẵn.

## 1. Tạo tệp để thực hành

Từ thư mục gốc, chạy lệnh sau. Script đọc dữ liệu mẫu đã có trong repo và dùng [schema.sql](../src/backend/schema.sql) để tạo các bảng.

```sh
python3 src/backend/catalog.py
```

Tự chạy lần thứ hai, rồi mở phiên SQL tương tác. Chế độ chỉ đọc bảo vệ dữ liệu trong các bài tập bên dưới.

```sh
python3 -i -c 'import sqlite3; db = sqlite3.connect("file:src/backend/.local/worldcup.sqlite?mode=ro", uri=True)'
```

Một **bảng** giống một trang tính có tên. Một **dòng** trong `matches` là một trận. Dùng `COUNT(*)` để đếm các dòng. Kết quả mong đợi là 104 ở cả hai lần nhập.

```python
db.execute("SELECT COUNT(*) FROM matches").fetchone()
# (104,)
```

## 2. Đi từ trận chung kết đến sân

`matches.number` là **khóa chính**. Nó nhận diện duy nhất một trận, nên dùng `WHERE number = 104` để chọn trận chung kết.

```sql
SELECT number, stadium_id FROM matches WHERE number = 104;
```

Kết quả là `104 | metlife`. `matches.stadium_id` là **khóa ngoại** trỏ đến một dòng trong `stadiums`. Tự thử ghép hai bảng bằng cặp cột đó để lấy tên sân. Dùng câu dưới đây để đối chiếu.

```sql
SELECT m.number, s.name
FROM matches AS m
JOIN stadiums AS s ON s.id = m.stadium_id
WHERE m.number = 104;
```

Kết quả là `104 | New York New Jersey Stadium`. Đây là tên sân MetLife dùng trong lịch giải. Để chạy một câu SQL trong phiên Python, truyền câu SQL vào `db.execute(...).fetchall()`.

## 3. Đi từ ghế đến phân khu

`seats.seat_number` có thể lặp giữa các hàng hoặc phân khu. `seats.id` mới là khóa nhận diện duy nhất của ghế. Tự tìm phân khu của ghế số 12 gắn với vé có mã khu Crow là `A`, rồi đối chiếu câu SQL.

```sql
SELECT o.match_number, o.section_id, s.section_number, s.row_name, s.seat_number
FROM ticket_offers AS o
JOIN seats AS s ON s.id = o.seat_id
WHERE o.section_id = 'A';
```

Kết quả là `104 | A | 302 | 21 | 12`. Giá trong `ticket_offers.price_cents` dùng cent để tránh sai số làm tròn khi lưu tiền.

```mermaid
erDiagram
    STADIUMS ||--o{ SECTIONS : contains
    STADIUMS ||--o{ MATCHES : hosts
    SECTIONS ||--o{ SEATS : contains
    SEATS ||--o{ TICKET_OFFERS : assigned
    MATCHES ||--o{ TICKET_OFFERS : offers
    TEAMS ||--o{ MATCHES : plays
    TEAMS ||--o{ PLAYERS : registers
    PLAYERS ||--o| PLAYER_PHOTOS : has
    METRICS ||--o{ METRIC_ENTRIES : measures
    PLAYERS o|--o{ METRIC_ENTRIES : contributes
    TEAMS ||--o{ METRIC_ENTRIES : contributes
```

## 4. Xem đội hình và nguồn ảnh

Lọc đội Argentina với mã `ARG`. Kết quả có 26 hồ sơ theo danh sách đội hình FIFA. `LEFT JOIN` giữ lại cả các dòng cầu thủ chưa có ảnh. Khi đó các trường ảnh có giá trị `NULL`, tức là chưa có dữ liệu.

```sql
SELECT p.shirt_number, p.name, p.position, ph.license
FROM players AS p
LEFT JOIN player_photos AS ph ON ph.player_id = p.id
WHERE p.team_id = 'ARG'
ORDER BY p.shirt_number;
```

Thử thay điều kiện cuối bằng `WHERE ph.player_id IS NULL` để liệt kê hồ sơ còn thiếu ảnh. Endpoint cầu thủ trả ảnh mặc định cho các hồ sơ này. Khi có ảnh, cột `source`, `author` và `license` trong `player_photos` cho biết cách ghi công.

## 5. Lần theo một lượt giữ vé

Chạy demo theo [hướng dẫn backend](../src/backend/README.md#chạy-demo-world-cup-và-lưu-lượt-giữ). Trong web, chọn trận chung kết, mở một ghế và nhập mã khách. Sau lượt giữ thành công, `GET /api/sections` trả số vé còn lại là 14. Khi khởi động lại Crow với cùng tệp snapshot, `GET /api/holds/{hold_id}` đọc lại lượt giữ đã tạo.

SQLite trả lời **ghế thuộc sân và trận nào**. Crow trả lời **ghế còn giữ được không và mã giữ hết hạn khi nào**. Lõi dùng các cấu trúc dữ liệu của đồ án để xử lý lượt giữ. Tệp snapshot lưu đủ dữ liệu để lõi dựng lại trạng thái khi mở lại.

```sh
python3 tests/test_worldcup_catalog.py
```

Bài kiểm tra tạo database tạm hai lần, đối chiếu số dòng, khóa ngoại, thống kê và tệp ảnh local. Dữ liệu nguồn và cách ghi công được ghi trong [README danh mục](../src/backend/catalog_data/README.md).
