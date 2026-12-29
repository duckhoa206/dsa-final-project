# Tác giả: Phạm Đức Khoa
# Id: 24149170
# Lần truy cập cuối: 29/12/2026
# Nội dung: Tạo bộ mẫu thống kê FIFA cho kiểm thử giao diện

import argparse
from contextlib import closing
import json
from pathlib import Path
import sqlite3
import sys

BACKEND = Path(__file__).resolve().parents[2] / "src/backend"
sys.path.insert(0, str(BACKEND))
from fifa_statistics import SCHEMA


SCORING = (("Goals", "Bàn thắng"), ("Assists", "Kiến tạo"))
MINUTES = ("TimePlayed", "Số phút thi đấu")
PLAYER_GROUPS = (
    ("gcp_top_scorer", "Chiếc giày vàng", (*SCORING, MINUTES)),
    ("gcp_attack", "Tấn công", (
        SCORING[1], ("AttemptAtGoalOnTarget", "Cú sút trúng đích"),
        ("AttemptAtGoal", "Cú sút"),
        ("NumberOfShotEndingSequences", "Chuỗi bóng kết thúc bằng cú sút"),
        ("XG", "Bàn thắng kỳ vọng (xG)"), SCORING[0],
        ("TakeOnsCompleted", "Rê bóng qua người"),
    )),
    ("gcp_distribution", "Phân phối bóng", (
        ("Passes", "Đường chuyền"), ("passAccuracy", "Chuyền chính xác (%)"),
        ("PassesCompleted", "Đường chuyền thành công"),
        ("CompletedBallProgressions", "Lần đưa bóng tiến lên thành công"),
        ("LinebreaksAttemptedCompleted", "Lần vượt tuyến thành công"),
    )),
    ("gcp_defending", "Phòng ngự", (
        ("DefensivePressuresApplied", "Lần gây áp lực phòng ngự"),
        ("ForcedTurnovers", "Lần buộc đối thủ mất bóng"),
    )),
    ("gcp_discipline", "Kỷ luật", (("YellowCards", "Thẻ vàng"), ("RedCards", "Tổng số thẻ đỏ"))),
    ("gcp_goalkeeping", "Thủ môn", (
        ("GoalkeeperSaves", "Pha cứu thua"),
        ("GoalkeeperDefensiveActionsInsidePenaltyArea", "Pha phòng ngự trong vòng cấm"),
        ("GoalkeeperDefensiveActionsOutsidePenaltyArea", "Pha phòng ngự ngoài vòng cấm"),
    )),
    ("gcp_movement", "Di chuyển", (("ReceptionsUnderPressure", "Lần nhận bóng dưới áp lực"),)),
    ("gcp_physical", "Thể lực", (
        ("Sprints", "Lượt bứt tốc"), ("TopSpeed", "Tốc độ tối đa (km/h)"),
        ("distanceKm", "Tổng quãng đường (km)"), ("MatchesPlayed", "Số trận thi đấu"), MINUTES,
    )),
)
POSITIONS = (
    ("Forward", "Tiền đạo", (270, 225, 200, 180)),
    ("Midfielder", "Tiền vệ", (270, 225, 180, 120)),
    ("Defender", "Hậu vệ", (270, 225, 180, 40)),
    ("Goalkeeper", "Thủ môn", (270, 225, 180, 0)),
)
TEAMS = (("mau-a", "Đội Mẫu A"), ("mau-b", "Đội Mẫu B"))


def player_values(position, number, minutes):
    if not minutes:
        return dict.fromkeys(key for _, _, columns in PLAYER_GROUPS for key, _ in columns) | {
            "TimePlayed": 0, "MatchesPlayed": 0,
        }

    goalkeeper = position == "Goalkeeper"
    goals = 9 - 2 * number if position == "Forward" else int(position == "Midfielder" and minutes >= 180)
    passes = minutes // 3 + 4 * number
    completed = passes - (5 + number)
    return {
        "TimePlayed": minutes, "MatchesPlayed": (minutes + 89) // 90,
        "Goals": goals, "Assists": 0 if goalkeeper else number % 3,
        "AttemptAtGoal": 0 if goalkeeper else goals + 2 * number,
        "AttemptAtGoalOnTarget": 0 if goalkeeper else goals + number,
        "XG": 0 if goalkeeper else round(goals * 0.7 + 0.15 * number, 2),
        "NumberOfShotEndingSequences": 0 if goalkeeper else 3 + 2 * number,
        "TakeOnsCompleted": 0 if goalkeeper else 1 + number,
        "Passes": passes, "PassesCompleted": completed,
        "passAccuracy": round(100 * completed / passes, 2),
        "CompletedBallProgressions": 3 * number,
        "LinebreaksAttemptedCompleted": 2 * number,
        "DefensivePressuresApplied": 0 if goalkeeper else 10 + 4 * number,
        "ForcedTurnovers": 0 if goalkeeper else number,
        "YellowCards": number % 2, "RedCards": 0,
        "GoalkeeperSaves": 3 + number if goalkeeper else None,
        "GoalkeeperDefensiveActionsInsidePenaltyArea": 7 + 2 * number if goalkeeper else None,
        "GoalkeeperDefensiveActionsOutsidePenaltyArea": 2 + number if goalkeeper else None,
        "ReceptionsUnderPressure": 0 if goalkeeper else 6 + 3 * number,
        "distanceKm": round(minutes * (0.055 if goalkeeper else 0.11), 2),
        "Sprints": number if goalkeeper else 3 * number,
        "TopSpeed": (22 if goalkeeper else 28) + number,
    }


def group(group_id, label, columns, rows):
    return {
        "id": group_id, "label": label,
        "columns": [{"key": key, "label": title} for key, title in columns],
        "rows": [
            {**row, "values": {key: row["values"][key] for key, _ in columns}}
            for row in rows
        ],
    }


def build_datasets():
    players = []
    for position, label, minutes_by_player in POSITIONS:
        for number, minutes in enumerate(minutes_by_player, 1):
            team_code, team_name = TEAMS[(number - 1) % len(TEAMS)]
            players.append({
                "id": f"mau-{position.lower()}-{number}", "name": f"{label} Mẫu {number}",
                "teamCode": team_code, "teamName": team_name, "position": position,
                "jerseyNumber": len(players) + 1, "birthDate": "2000-01-01",
                "values": player_values(position, number, minutes),
            })
    players.sort(key=lambda row: row["values"]["Goals"] or 0, reverse=True)

    teams = []
    for code, name in TEAMS:
        values = {
            key: sum(row["values"][key] or 0 for row in players if row["teamCode"] == code)
            for key, _ in SCORING
        }
        teams.append({"id": code, "name": name, "teamCode": code, "teamName": name, "values": values})

    metadata = {"source": "#du-lieu-mau", "statisticsSource": "Dữ liệu mẫu E2E", "unmatchedStatisticIds": []}
    return {
        "player": {**metadata, "groups": [
            group(group_id, label, columns, players) for group_id, label, columns in PLAYER_GROUPS
        ]},
        "team": {**metadata, "groups": [group("gct_attack", "Tấn công", SCORING, teams)]},
    }


def seed_fifa_players(db_path):
    with closing(sqlite3.connect(db_path.resolve().as_uri() + "?mode=rw", uri=True)) as db:
        db.executescript(SCHEMA)
        with db:
            db.executemany("INSERT INTO fifa_datasets (kind, payload) VALUES (?, ?)", [
                (kind, json.dumps(dataset, ensure_ascii=False)) for kind, dataset in build_datasets().items()
            ])


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Nạp thống kê mẫu vào SQLite kiểm thử đã khởi tạo")
    parser.add_argument("--db", type=Path, required=True)
    seed_fifa_players(parser.parse_args().db)
