# Tác giả: Phạm Đức Khoa
# Id: 24149170
# Lần truy cập cuối: 29/12/2026
# Nội dung: Lưu thống kê FIFA và ảnh trong SQLite

import argparse
from contextlib import closing
from hashlib import sha256
import json
from pathlib import Path
import sqlite3

from catalog import DEFAULT_DB, initialize

ASSET_URL = "/api/statistics/assets/"
SCHEMA = """
CREATE TABLE IF NOT EXISTS fifa_assets (
    digest TEXT PRIMARY KEY,
    source TEXT NOT NULL,
    content_type TEXT NOT NULL,
    body BLOB NOT NULL
);
CREATE TABLE IF NOT EXISTS fifa_datasets (
    kind TEXT PRIMARY KEY CHECK (kind IN ('team', 'player')),
    payload TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS fifa_overview (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    payload TEXT NOT NULL
);
"""


def import_bundle(path, db_path):
    payload = json.loads(path.read_bytes())
    if payload.get("missingAssets"):
        raise ValueError("Bundle tải thiếu ảnh. Chạy lại script tải trước khi nhập SQLite.")
    if set(payload["datasets"]) != {"team", "player"}:
        raise ValueError("Thiếu một bảng thống kê FIFA.")
    if not db_path.exists():
        initialize(db_path)
    with closing(sqlite3.connect(db_path)) as db:
        db.executescript(SCHEMA)
        with db:
            for digest, asset in payload["assets"].items():
                content_path = (path.parent / asset["path"]).resolve()
                if not content_path.is_relative_to(path.parent.resolve()):
                    raise ValueError("Tệp ảnh phải nằm trong thư mục bundle.")
                body = content_path.read_bytes()
                mime = asset["contentType"]
                if sha256(body).hexdigest() != digest or mime not in {"image/png", "image/jpeg", "image/webp"}:
                    raise ValueError(f"Asset không hợp lệ: {digest}")
                db.execute("INSERT OR IGNORE INTO fifa_assets VALUES (?, ?, ?, ?)",
                           (digest, asset["source"], mime, body))
            # Bỏ ảnh của lần nhập trước mà bundle này không còn dùng.
            db.execute("DELETE FROM fifa_assets WHERE digest NOT IN (SELECT value FROM json_each(?))",
                       (json.dumps(list(payload["assets"])),))

            for kind, dataset in payload["datasets"].items():
                for group in dataset["groups"]:
                    for row in group["rows"]:
                        for field in ("photo", "flag"):
                            asset_key = row.pop(field, None)
                            if asset_key:
                                if asset_key not in payload["assets"]:
                                    raise ValueError(f"Thiếu asset {asset_key}")
                                row[field + "Url"] = ASSET_URL + asset_key
                                if field == "photo":
                                    row["photoSource"] = payload["assets"][asset_key]["source"]
                db.execute("""INSERT INTO fifa_datasets VALUES (?, ?)
                              ON CONFLICT(kind) DO UPDATE SET payload=excluded.payload""",
                           (kind, json.dumps(dataset, ensure_ascii=False, allow_nan=False)))
            if "overview" in payload:
                overview = payload["overview"]
                if len(overview["standings"]) != 48 or not overview["totals"] or not overview["leaderboards"]:
                    raise ValueError("Thiếu dữ liệu tổng quan World Cup.")
                db.execute("""INSERT INTO fifa_overview VALUES (1, ?)
                              ON CONFLICT(id) DO UPDATE SET payload=excluded.payload""",
                           (json.dumps(overview, ensure_ascii=False, allow_nan=False),))
        return db.execute("SELECT count(*) FROM fifa_assets").fetchone()[0]


def load_datasets(path):
    with closing(sqlite3.connect(path)) as db:
        if not db.execute("SELECT 1 FROM sqlite_schema WHERE name='fifa_datasets'").fetchone():
            return {}
        return {kind: json.loads(payload) for kind, payload in db.execute("SELECT * FROM fifa_datasets")}


def load_overview(path):
    with closing(sqlite3.connect(path)) as db:
        if not db.execute("SELECT 1 FROM sqlite_schema WHERE name='fifa_overview'").fetchone():
            return None
        row = db.execute("SELECT payload FROM fifa_overview WHERE id=1").fetchone()
        return json.loads(row[0]) if row else None


def load_asset(path, digest):
    with closing(sqlite3.connect(path)) as db:
        if not db.execute("SELECT 1 FROM sqlite_schema WHERE name='fifa_assets'").fetchone():
            return None
        return db.execute("SELECT content_type, body FROM fifa_assets WHERE digest=?", (digest,)).fetchone()


def scoring_preview(dataset, kind):
    group_id = {"team": "gct_attack", "player": "gcp_top_scorer"}[kind]
    group = next((item for item in dataset["groups"] if item["id"] == group_id), None)
    if group is None:
        return {"source": dataset["source"], "groups": []}

    keys = {"Goals", "Assists"}
    columns = [column for column in group["columns"] if column["key"] in keys]
    rows = [row for row in group["rows"] if row["values"].get("Goals") is not None]
    rows.sort(key=lambda row: row["values"]["Goals"], reverse=True)
    return {
        "source": dataset["source"],
        "groups": [{
            **group,
            "columns": columns,
            "rows": [
                {**row, "values": {key: value for key, value in row["values"].items() if key in keys}}
                for row in rows[:4]
            ],
        }],
    }


def catalog_links(datasets, players):
    groups = datasets.get("team", {}).get("groups", [])
    labels = {player["team_id"]: player["team"] for player in players}
    flags = {
        label: row["flagUrl"]
        for group in groups for row in group["rows"] if row.get("flagUrl")
        for label in (row.get("teamCode"), row["name"]) if label
    }
    profiles = datasets.get("player", {}).get("groups", [])
    for group in groups + profiles:
        for row in group["rows"]:
            row["teamLabel"] = labels.get(row.get("teamCode"), row.get("teamName"))
    photos = {
        (row.get("teamCode"), row.get("jerseyNumber"), row.get("birthDate")): row
        for group in profiles for row in group["rows"] if row.get("photoUrl")
    }
    for player in players:
        flag = flags.get(player["team_id"])
        if flag:
            flags[player["team"]] = flag
        photo = photos.get((player["team_id"], player["shirt_number"], player["birth_date"]))
        if photo:
            player.update(
                photo_url=photo["photoUrl"], photo_source=photo["photoSource"],
                photo_author=None, photo_license=None, photo_license_url=None,
            )
    return flags


def main():
    parser = argparse.ArgumentParser(description="Nhập số liệu FIFA và ảnh vào SQLite")
    parser.add_argument("bundle", type=Path)
    parser.add_argument("--db", type=Path, default=DEFAULT_DB)
    args = parser.parse_args()
    print(f"{import_bundle(args.bundle, args.db)} asset trong {args.db}")


if __name__ == "__main__":
    main()
