# Tác giả: Phạm Đức Khoa
# Id: 24149170
# Lần truy cập cuối: 28/12/2026
# Nội dung: Kiểm thử dữ liệu World Cup 2026

import sys
import tempfile
import unittest
from contextlib import closing
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src/backend"))
from catalog import DATA, connect, export_offers, initialize, load_catalog


class CatalogTest(unittest.TestCase):
    def test_offline_seed_and_relations(self):
        with tempfile.TemporaryDirectory() as folder:
            db_path = Path(folder) / "worldcup.sqlite"
            initialize(db_path)
            initialize(db_path)
            with closing(connect(db_path)) as db:
                self.assertEqual(db.execute("PRAGMA foreign_key_check").fetchall(), [])
                for table, count in [("matches", 104), ("teams", 48), ("stadiums", 16),
                                     ("seats", 17), ("ticket_offers", 17), ("players", 1248)]:
                    self.assertEqual(db.execute(f"SELECT count(*) FROM {table}").fetchone()[0], count)
                self.assertEqual(db.execute("SELECT count(*) FROM players WHERE source = ''").fetchone()[0], 0)
                self.assertEqual(db.execute("""
                    SELECT count(*) FROM metric_entries e JOIN players p ON p.id = e.player_id
                    WHERE e.team_id <> p.team_id
                """).fetchone()[0], 0)
                self.assertEqual(db.execute("""
                    SELECT count(*) FROM ticket_offers o JOIN matches m ON m.number = o.match_number
                    JOIN seats s ON s.id = o.seat_id WHERE m.stadium_id <> s.stadium_id
                """).fetchone()[0], 0)
                for photo in db.execute("SELECT path, source, license FROM player_photos"):
                    self.assertTrue((DATA / "photos" / photo["path"]).is_file())
                    self.assertTrue(photo["source"] and photo["license"])

            catalog = load_catalog(db_path)
            self.assertEqual(len(catalog["statistics"]["leaderboards"]), 6)
            self.assertEqual(len(catalog["stadiums"]["metlife"]["offers"]), 17)
            self.assertTrue(catalog["stadiums"]["metlife"]["geometry"]["sections"])
            final = catalog["matches"][-1]
            self.assertEqual((final["number"], final["score"], final["extra_time"]), (104, "1–0", True))
            shootouts = [m for m in catalog["matches"] if m["home_penalties"] is not None]
            self.assertEqual(len(shootouts), 4)
            self.assertTrue(all(m["home_goals"] == m["away_goals"] for m in shootouts))

    def test_existing_database_picks_up_seat_changes(self):
        with tempfile.TemporaryDirectory() as folder:
            db_path = Path(folder) / "worldcup.sqlite"
            initialize(db_path)
            with closing(connect(db_path)) as db, db:
                db.execute("DELETE FROM ticket_offers WHERE section_id = 'B'")
                db.execute("UPDATE ticket_offers SET price_cents = 1 WHERE section_id = 'A'")
            offers = load_catalog(db_path)["stadiums"]["metlife"]["offers"]
            self.assertEqual(len(offers), 17)
            self.assertEqual({row["sectionId"]: row["priceCents"] for row in offers}["A"], 9790)

    def test_export_keeps_section_capacity(self):
        with tempfile.TemporaryDirectory() as folder:
            db_path = Path(folder) / "worldcup.sqlite"
            initialize(db_path)
            with closing(connect(db_path)) as db:
                exported = {row["sectionId"]: row.get("capacity") for row in export_offers(db)}
            self.assertEqual((exported["DEMO-124"], exported["DEMO-128"], exported["A"]), (5, 10, None))


if __name__ == "__main__":
    unittest.main()
