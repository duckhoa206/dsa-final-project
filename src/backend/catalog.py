# Tác giả: Phạm Đức Khoa
# Id: 24149170
# Lần truy cập cuối: 28/12/2026
# Nội dung: Tạo và đọc danh mục World Cup 2026

import argparse
import json
import sqlite3
from contextlib import closing
from pathlib import Path

HERE = Path(__file__).resolve().parent
DATA = HERE / "catalog_data"
ASSETS = HERE.parents[1] / "Khoa/src/frontend/src/assets"
DEFAULT_DB = HERE / ".local/worldcup.sqlite"
SQUAD_SOURCE = "https://fdp.fifa.org/assetspublic/ce281/pdf/SquadLists-English.pdf"
FINAL = 104


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8"))


def connect(path):
    db = sqlite3.connect(path)
    db.row_factory = sqlite3.Row
    db.execute("PRAGMA foreign_keys = ON")
    return db


def upsert(db, table, rows, key):
    # Tên bảng và cột đều đến từ mã seed. Giá trị luôn truyền qua tham số.
    if rows:
        columns = list(rows[0])
        values = ", ".join(f":{name}" for name in columns)
        updates = ", ".join(f"{name} = excluded.{name}" for name in columns if name not in key)
        db.executemany(
            f"INSERT INTO {table} ({', '.join(columns)}) VALUES ({values}) "
            f"ON CONFLICT ({', '.join(key)}) DO UPDATE SET {updates}",
            rows,
        )


def sync_offers(db):
    # demo-seats.json là nguồn chuẩn của ghế bán và giá, cũng là cấu hình khu mà Crow nạp.
    offers = read_json(ASSETS / "demo-seats.json")
    seats = [{"id": f"metlife-{row['stadiumSection']}-{row['row']}-{row['number']}",
              "stadium_id": "metlife", "section_number": row["stadiumSection"],
              "row_name": row["row"], "seat_number": row["number"]} for row in offers]
    upsert(db, "seats", seats, ("id",))
    db.execute("DELETE FROM ticket_offers WHERE match_number = ?", (FINAL,))
    upsert(db, "ticket_offers", [
        {"section_id": offer["sectionId"], "match_number": FINAL,
         "seat_id": seat["id"], "price_cents": offer["priceCents"]}
        for offer, seat in zip(offers, seats, strict=True)
    ], ("section_id",))


def export_offers(db):
    # SQLite không lưu sức chứa, nên lấy lại từ demo-seats.json để lệnh xuất không làm mất.
    capacities = {row["sectionId"]: row["capacity"]
                  for row in read_json(ASSETS / "demo-seats.json") if "capacity" in row}
    offers = load_stadiums(db)["metlife"]["offers"]
    for offer in offers:
        if offer["sectionId"] in capacities:
            offer["capacity"] = capacities[offer["sectionId"]]
    return offers


def initialize(path):
    path.parent.mkdir(parents=True, exist_ok=True)
    with closing(connect(path)) as db:
        db.executescript((HERE / "schema.sql").read_text(encoding="utf-8"))
        with db:
            geometry = read_json(ASSETS / "stadium-sections.json")
            stadiums = read_json(DATA / "stadiums.json")
            for stadium in stadiums:
                is_metlife = stadium["id"] == "metlife"
                stadium["map_width"] = geometry["width"] if is_metlife else None
                stadium["map_height"] = geometry["height"] if is_metlife else None
            upsert(db, "stadiums", stadiums, ("id",))
            upsert(db, "sections", [
                {"stadium_id": "metlife", "position": index, "number": row["number"],
                 "outline": row["outline"], "x": row["x"], "y": row["y"],
                 "rotation": row["rotation"], "vertical_label": row["verticalLabel"]}
                for index, row in enumerate(geometry["sections"])
            ], ("stadium_id", "number"))

            for table, key in (("teams", "id"), ("matches", "number"), ("players", "id")):
                rows = read_json(DATA / f"{table}.json")
                if table == "players":
                    rows = [{**row, "source": SQUAD_SOURCE} for row in rows]
                upsert(db, table, rows, (key,))

            sync_offers(db)
            db.execute("DELETE FROM player_photos")
            upsert(db, "player_photos", read_json(DATA / "photos.json"), ("player_id",))

            metrics = read_json(DATA / "metrics.json")
            upsert(db, "metrics", [
                {key: value for key, value in metric.items() if key != "entries"} for metric in metrics
            ], ("id",))
            db.execute("DELETE FROM metric_entries")
            upsert(db, "metric_entries", [
                {"metric_id": metric["id"], "position": index, **entry}
                for metric in metrics for index, entry in enumerate(metric["entries"])
            ], ("metric_id", "position"))
            upsert(db, "standings", [
                {"position": rank, "team_id": team, "label": label}
                for rank, (team, label) in enumerate([
                    ("ESP", "Vô địch"), ("ARG", "Á quân"), ("ENG", "Hạng ba"), ("FRA", "Hạng tư")
                ], 1)
            ], ("position",))
            goals = db.execute("SELECT SUM(home_goals + away_goals) FROM matches").fetchone()[0]
            matches = db.execute("SELECT COUNT(*) FROM matches").fetchone()[0]
            upsert(db, "tournament_totals", [
                {"label": label, "value": value} for label, value in
                [("Đội tuyển", len(read_json(DATA / "teams.json"))), ("Trận đấu", matches),
                 ("Thành phố", len(stadiums)), ("Bàn thắng", goals), ("Bàn/trận", goals / matches)]
            ], ("label",))


def rows(db, query, params=()):
    return [dict(row) for row in db.execute(query, params)]


def load_matches(db):
    matches = rows(db, """
        SELECT m.*, h.label AS home, a.label AS away, s.name AS stadium
        FROM matches m
        JOIN teams h ON h.id = m.home_id JOIN teams a ON a.id = m.away_id
        JOIN stadiums s ON s.id = m.stadium_id
        ORDER BY m.date, m.number
    """)
    for match in matches:
        match["score"] = f"{match['home_goals']}–{match['away_goals']}"
        match["extra_time"] = bool(match["extra_time"])
    return matches


def load_statistics(db):
    metrics = rows(db, "SELECT * FROM metrics ORDER BY rowid")
    for metric in metrics:
        metric["entries"] = rows(db, """
            SELECT t.label AS team, e.player_label AS player, e.value
            FROM metric_entries e JOIN teams t ON t.id = e.team_id
            WHERE e.metric_id = ? ORDER BY e.position
        """, (metric["id"],))
    return {
        "leaderboards": metrics,
        "standings": rows(db, """
            SELECT t.label AS team, s.label AS position
            FROM standings s JOIN teams t ON t.id = s.team_id ORDER BY s.position
        """),
        "totals": rows(db, "SELECT label, value FROM tournament_totals ORDER BY rowid"),
    }


def load_stadiums(db):
    stadiums = rows(db, "SELECT * FROM stadiums")
    photos = {}
    if db.execute("SELECT 1 FROM sqlite_schema WHERE name = 'stadium_pitch_photos'").fetchone():
        photos = {photo["stadium_id"]: photo for photo in rows(db, """
            SELECT stadium_id, source, author, license_url
            FROM stadium_pitch_photos
        """)}
    for stadium in stadiums:
        id = stadium["id"]
        photo = photos.get(id)
        stadium["pitch_photo"] = {**photo, "url": f"/api/catalog/stadiums/{id}/pitch-photo"} if photo else None
        sections = rows(db, """
            SELECT number, outline, x, y, rotation, vertical_label AS verticalLabel
            FROM sections WHERE stadium_id = ? ORDER BY position
        """, (id,))
        for section in sections:
            section["verticalLabel"] = bool(section["verticalLabel"])
        stadium["geometry"] = (
            {"width": stadium["map_width"], "height": stadium["map_height"], "sections": sections}
            if sections else None
        )
        stadium["offers"] = rows(db, """
            SELECT s.section_number || '-' || s.row_name AS id,
                   s.section_number AS stadiumSection, s.row_name AS row, s.seat_number AS number,
                   o.section_id AS sectionId, o.price_cents AS priceCents
            FROM ticket_offers o JOIN seats s ON s.id = o.seat_id
            WHERE s.stadium_id = ? AND o.match_number = ? ORDER BY o.rowid
        """, (id, FINAL))
    return {stadium["id"]: stadium for stadium in stadiums}


def load_players(db):
    players = rows(db, """
        SELECT p.*, t.label AS team, ph.path AS photo_file, ph.source AS photo_source,
               ph.author AS photo_author, ph.license AS photo_license, ph.license_url AS photo_license_url
        FROM players p JOIN teams t ON t.id = p.team_id
        LEFT JOIN player_photos ph ON ph.player_id = p.id
        ORDER BY p.team_id, p.shirt_number
    """)
    for player in players:
        file = player.pop("photo_file")
        player["photo_url"] = f"/api/catalog/photos/{file or 'default.png'}"
    return players


def load_catalog(path):
    created = not path.exists()
    if created:
        initialize(path)
    with closing(connect(path)) as db:
        if not created:
            with db:
                sync_offers(db)
        return {"matches": load_matches(db), "statistics": load_statistics(db),
                "stadiums": load_stadiums(db), "players": load_players(db)}


def load_pitch_photo(path, stadium_id):
    with closing(connect(path)) as db:
        if not db.execute("SELECT 1 FROM sqlite_schema WHERE name = 'stadium_pitch_photos'").fetchone():
            return None
        row = db.execute("SELECT image FROM stadium_pitch_photos WHERE stadium_id = ?", (stadium_id,)).fetchone()
        return row["image"] if row else None


def main():
    parser = argparse.ArgumentParser(description="Tạo database World Cup 2026 từ dữ liệu local")
    parser.add_argument("--db", type=Path, default=DEFAULT_DB)
    parser.add_argument("--export-seats", type=Path)
    parser.add_argument("--pitch-photo", type=Path, help="Ảnh WebP dùng cho mặt sân MetLife")
    parser.add_argument("--photo-source")
    parser.add_argument("--photo-author")
    parser.add_argument("--photo-license-url")
    args = parser.parse_args()
    photo = None
    if args.pitch_photo:
        if not all((args.photo_source, args.photo_author, args.photo_license_url)):
            parser.error("--pitch-photo cần nguồn, tác giả và đường dẫn giấy phép")
        try:
            photo = args.pitch_photo.read_bytes()
        except OSError as error:
            parser.error(str(error))
        if photo[:4] != b"RIFF" or photo[8:12] != b"WEBP":
            parser.error("--pitch-photo cần tệp WebP")

    initialize(args.db)
    if photo is not None:
        with closing(connect(args.db)) as db, db:
            upsert(db, "stadium_pitch_photos", [{
                "stadium_id": "metlife", "image": photo, "source": args.photo_source,
                "author": args.photo_author, "license_url": args.photo_license_url,
            }], ("stadium_id",))
    if args.export_seats:
        with closing(connect(args.db)) as db:
            offers = export_offers(db)
        args.export_seats.parent.mkdir(parents=True, exist_ok=True)
        args.export_seats.write_text(json.dumps(offers, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(args.db)


if __name__ == "__main__":
    main()
