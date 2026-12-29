# Tác giả: Phạm Đức Khoa
# Id: 24149170
# Lần truy cập cuối: 29/12/2026
# Nội dung: Kiểm thử phân tích cầu thủ và hai API thống kê

import json
import os
import sqlite3
import sys
import tempfile
import unittest
from contextlib import closing
from copy import deepcopy
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient

BACKEND = Path(__file__).resolve().parents[1] / "src/backend"
sys.path.insert(0, str(BACKEND))
from api import app
from catalog import initialize
from fifa_statistics import SCHEMA, catalog_links
from player_analysis import build_player_analysis, merge_players


def row(player_id, minutes, position="Forward", birth_date=None, **values):
    return {
        "id": player_id, "name": "Cầu thủ " + player_id, "position": position,
        "teamCode": "FRA", "teamName": "France", "birthDate": birth_date,
        "values": {"TimePlayed": minutes, **values},
    }


def dataset(*rows):
    return {"source": "FIFA", "groups": [{"rows": list(rows)}]}


class PlayerAnalysisTest(unittest.TestCase):
    def test_merge_preserves_input_and_non_null_values(self):
        data = dataset(row("a", 180, Goals=0, XG=None), row("b", 90, Goals=1))
        data["groups"].append({"rows": [
            row("b", None, XG=0.2), row("a", None, birth_date="2000-01-01", Goals=None, XG=3, MatchesPlayed=2),
        ]})
        original = deepcopy(data)
        summary, players = build_player_analysis(data)
        self.assertEqual(data, original)
        self.assertEqual(summary["players"], {"total": 2, "played": 2})
        self.assertEqual(players["a"]["age"], 26)
        self.assertEqual(players["a"]["matches"], 2)
        self.assertEqual(players["a"]["totals"]["Goals"], 0)
        self.assertEqual(players["a"]["totals"]["XG"], 3)
        self.assertEqual(players["a"]["values"]["XG"], 1.5)
        self.assertEqual(players["b"]["values"]["XG"], 0.2)

    def test_minute_thresholds(self):
        cases = [
            (None, "none"), (0, "none"), (89.9, "totals"),
            (90, "limited"), (179.9, "limited"), (180, "full"),
        ]
        summary, players = build_player_analysis(dataset(*(row(str(m), m, Goals=1) for m, _ in cases)))
        self.assertEqual(summary["players"], {"total": 6, "played": 4})
        self.assertEqual(summary["thresholds"], {"radar": 90, "rank": 180})
        self.assertEqual(summary["averages"]["Forward"]["ranked"], 1)
        for minutes, sample in cases:
            with self.subTest(minutes=minutes):
                player = players[str(minutes)]
                self.assertEqual(player["sample"], sample)
                self.assertEqual(player["minutes"], minutes or 0)
                self.assertEqual(player["totals"]["Goals"], 1)
                self.assertEqual(player["values"] is None, sample in ("none", "totals"))
                self.assertEqual(player["radar"] is None, sample in ("none", "totals"))
                self.assertEqual(player["percentiles"] is None, sample != "full")
                self.assertEqual(player["peers"], 1)
        self.assertIsNone(players["180"]["percentiles"]["Goals"])

    def test_weighted_averages_and_top_speed(self):
        summary, players = build_player_analysis(dataset(
            row("a", 180, Goals=2, Passes=80, PassesCompleted=60, TopSpeed=30, distanceKm=21),
            row("b", 360, Goals=0, Passes=10, PassesCompleted=9, TopSpeed=34),
            row("c", 45, Goals=1, Passes=10, PassesCompleted=1, TopSpeed=40),
            row("d", 0, Goals=9, Passes=100, PassesCompleted=0),
        ))
        values = summary["averages"]["outfield"]["values"]
        self.assertAlmostEqual(values["Goals"], 0.46153846153846156)
        self.assertEqual(values["passAccuracy"], 70)
        self.assertEqual(values["TopSpeed"], 32)
        self.assertEqual(values["distanceKm"], 10.5)
        self.assertEqual(players["a"]["values"]["passAccuracy"], 75)
        self.assertEqual(players["a"]["values"]["TopSpeed"], 30)
        self.assertEqual(players["a"]["values"]["distanceKm"], 10.5)

    def test_missing_values_and_zero(self):
        summary, players = build_player_analysis(dataset(
            row("a", 180, XG=None, TakeOnsCompleted=None, Passes=50, PassesCompleted=None),
            row("b", 180, XG=0, Passes=0, PassesCompleted=0),
            row("c", 180, XG=4, Passes=10, PassesCompleted=8),
        ))
        profile = summary["profiles"]["outfield"]
        self.assertIn("TakeOnsCompleted", summary["missingMetrics"])
        self.assertNotIn("TakeOnsCompleted", profile["axes"])
        self.assertNotIn("TakeOnsCompleted", [m["key"] for g in profile["groups"] for m in g["metrics"]])
        self.assertNotIn("TakeOnsCompleted", players["a"]["values"])
        self.assertEqual(summary["averages"]["Forward"]["values"]["XG"], 1)
        self.assertEqual(summary["averages"]["Forward"]["values"]["passAccuracy"], 80)
        for field in ("values", "radar", "percentiles"):
            self.assertIsNone(players["a"][field]["XG"])
            self.assertEqual(players["b"][field]["XG"], 0)
        self.assertIsNone(players["b"]["values"]["passAccuracy"])
        self.assertEqual(players["c"]["percentiles"]["XG"], 100)
        self.assertEqual(players["c"]["peers"], 3)

    def test_shared_scale_and_separate_positions(self):
        summary, players = build_player_analysis(dataset(
            row("a", 180, "Defender", XG=0, TakeOnsCompleted=0),
            row("b", 180, "Midfielder", XG=4, TakeOnsCompleted=2),
            row("c", 180, "Forward", XG=8, TakeOnsCompleted=4),
            row("d", 90, "Forward", XG=10),
            row("e", 180, "Goalkeeper", XG=100, GoalkeeperSaves=6, Passes=10, PassesCompleted=8,
                GoalkeeperDefensiveActionsInsidePenaltyArea=20, GoalkeeperDefensiveActionsOutsidePenaltyArea=10,
                LinebreaksAttemptedCompleted=4),
        ))
        profile = summary["profiles"]["outfield"]
        self.assertEqual(profile["axes"], ["XG", "TakeOnsCompleted"])
        self.assertEqual(profile["scales"]["XG"], {"low": 0.2, "high": 3.8})
        self.assertEqual(players["a"]["radar"]["XG"], 0)
        self.assertAlmostEqual(players["b"]["radar"]["XG"], 50)
        self.assertEqual(players["c"]["radar"]["XG"], 100)
        self.assertEqual(players["d"]["radar"]["XG"], 100)
        self.assertIsNone(players["b"]["percentiles"]["XG"])
        self.assertAlmostEqual(summary["averages"]["Midfielder"]["radar"]["XG"], 50)
        self.assertEqual(summary["averages"]["outfield"]["played"], 4)
        self.assertEqual(summary["averages"]["Goalkeeper"]["values"]["GoalkeeperSaves"], 3)
        self.assertEqual(players["e"]["profile"], "goalkeeper")
        self.assertNotIn("XG", players["e"]["values"])
        self.assertEqual(summary["profiles"]["goalkeeper"]["axes"], [
            "GoalkeeperSaves", "GoalkeeperDefensiveActionsInsidePenaltyArea",
            "GoalkeeperDefensiveActionsOutsidePenaltyArea", "PassesCompleted",
            "passAccuracy", "LinebreaksAttemptedCompleted",
        ])

    def test_ties_and_constant_axis(self):
        _, players = build_player_analysis(dataset(
            row("a", 180, XG=0, ForcedTurnovers=0), row("b", 180, XG=2, ForcedTurnovers=0),
            row("c", 360, XG=4, ForcedTurnovers=0), row("d", 180, XG=6, ForcedTurnovers=0),
            row("e", 180, "Defender", XG=0),
        ))
        for pid in ("b", "c"):
            self.assertEqual(players[pid]["peers"], 4)
            self.assertEqual(players[pid]["percentiles"]["XG"], 33)
            self.assertEqual(players[pid]["percentiles"]["ForcedTurnovers"], 0)
            self.assertIsNone(players[pid]["radar"]["ForcedTurnovers"])

    def test_integer_percentile(self):
        _, players = build_player_analysis(dataset(*(row(str(i), 180, Goals=i) for i in range(101))))
        self.assertEqual(players["29"]["percentiles"]["Goals"], 29)

    def test_age_on_final_date(self):
        _, players = build_player_analysis(dataset(
            row("a", 0, birth_date="2000-07-18"), row("b", 0, birth_date="2000-07-19"),
            row("c", 0, birth_date="2000-07-20"), row("d", 0),
        ))
        self.assertEqual([players[pid]["age"] for pid in "abcd"], [26, 26, 25, None])

    def test_real_fifa_data(self):
        path = BACKEND / ".local/worldcup.sqlite"
        if not path.is_file():
            self.skipTest("Chưa có SQLite World Cup")
        with closing(sqlite3.connect(path.as_uri() + "?mode=ro", uri=True)) as db:
            if not db.execute("SELECT 1 FROM sqlite_schema WHERE name='fifa_datasets'").fetchone():
                self.skipTest("Chưa nhập thống kê FIFA")
            record = db.execute("SELECT payload FROM fifa_datasets WHERE kind='player'").fetchone()
        if not record:
            self.skipTest("Chưa nhập thống kê cầu thủ")
        data = json.loads(record[0])
        catalog_links({"player": data}, [])
        merged = merge_players(data)
        goals = sum(p["values"][key] for p in merged.values() for key in ("Goals", "OwnGoals"))
        self.assertEqual(goals, 308)
        _, players = build_player_analysis(data)
        self.assertEqual(round(players["389867"]["values"]["XG"], 2), 0.76)
        self.assertEqual(players["389867"]["percentiles"]["XG"], 97)


class PlayerApiTest(unittest.TestCase):
    def setUp(self):
        folder = self.enterContext(tempfile.TemporaryDirectory())
        self.path = Path(folder) / "worldcup.sqlite"
        self.enterContext(patch.dict(os.environ, {"WORLDCUP_DB": str(self.path)}))

    def test_summary_detail_and_unknown_id(self):
        initialize(self.path)
        data = dataset(row("42", 180, XG=3))
        with closing(sqlite3.connect(self.path)) as db, db:
            db.executescript(SCHEMA)
            db.execute("INSERT INTO fifa_datasets VALUES ('player', ?)", (json.dumps(data),))
        with TestClient(app) as client:
            summary = client.get("/api/statistics/players/summary")
            self.assertEqual(summary.status_code, 200)
            self.assertEqual(summary.json()["players"], {"total": 1, "played": 1})
            detail = client.get("/api/statistics/players/42")
            self.assertEqual(detail.status_code, 200)
            self.assertEqual(detail.json()["values"]["XG"], 1.5)
            self.assertEqual(detail.json()["teamLabel"], "Pháp")
            unknown = client.get("/api/statistics/players/unknown")
            self.assertEqual(unknown.status_code, 404)
            self.assertEqual(unknown.json(), {"ok": False, "code": "PLAYER_NOT_FOUND", "value": None})

    def test_missing_dataset(self):
        with TestClient(app) as client:
            for path in ("summary", "42"):
                response = client.get("/api/statistics/players/" + path)
                self.assertEqual(response.status_code, 503)
                self.assertEqual(response.json(), {"ok": False, "code": "FIFA_DATASET_UNAVAILABLE", "value": None})


if __name__ == "__main__":
    unittest.main()
