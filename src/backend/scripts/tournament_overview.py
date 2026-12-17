# Tác giả: Phạm Đức Khoa
# Id: 24149170
# Lần truy cập cuối: 16/12/2026
# Nội dung: Tính bảng xếp hạng chung cuộc và tổng hợp số liệu World Cup

from collections import defaultdict

STANDINGS_SOURCE = "https://www.fifa.com/en/tournaments/mens/worldcup/canadamexicousa2026/articles/final-tournament-standings"
TOTALS_SOURCE = "https://inside.fifa.com/tournament-organisation/fifa-world-cup-2026-by-the-numbers/on-the-pitch"
STAGES = ("Vòng bảng", "Vòng 32 đội", "Vòng 16 đội", "Tứ kết", "Bán kết")
FINAL_POSITIONS = ("Vô địch", "Á quân", "Hạng ba", "Hạng tư")


def build_overview(matches, city_count, teams, metrics, results_source):
    """Dùng điểm, hiệu số, bàn thắng để xếp các đội dừng ở cùng một vòng."""
    if sorted(m["number"] for m in matches) != list(range(1, 105)):
        raise ValueError("Lịch World Cup cần đủ 104 trận với mã riêng.")

    labels = {team["id"]: team["label"] for team in teams}
    records = defaultdict(lambda: {"stage": 0, "points": 0, "difference": 0, "goals": 0})
    top_four = []
    goals = 0
    for match in sorted(matches, key=lambda match: match["number"]):
        stage = match["stage"]
        home, away = match["home_id"], match["away_id"]
        home_goals, away_goals = match["home_goals"], match["away_goals"]
        goals += home_goals + away_goals
        if stage in ("Tranh hạng ba", "Chung kết"):
            if home_goals == away_goals:
                home_wins = match["home_penalties"] > match["away_penalties"]
            else:
                home_wins = home_goals > away_goals
            places = [home, away] if home_wins else [away, home]
            if stage == "Chung kết":
                top_four = places + top_four
            else:
                top_four = places
        for team, scored, conceded in ((home, home_goals, away_goals), (away, away_goals, home_goals)):
            record = records[team]
            if stage in STAGES:
                record["stage"] = max(record["stage"], STAGES.index(stage))
            record["points"] += 3 if scored > conceded else int(scored == conceded)
            record["difference"] += scored - conceded
            record["goals"] += scored

    if len(top_four) != 4 or set(records) != labels.keys() or len(labels) != 48 or city_count != 16:
        raise ValueError("Danh mục World Cup thiếu đội, vị trí chung cuộc hoặc thành phố.")

    standings = [
        {"rank": rank, "team": labels[team], "position": position}
        for rank, (team, position) in enumerate(zip(top_four, FINAL_POSITIONS, strict=True), 1)
    ]

    def score(team):
        row = records[team]
        return row["stage"], row["points"], row["difference"], row["goals"]

    remaining = sorted(records.keys() - set(top_four), key=lambda team: (tuple(-value for value in score(team)), team))
    last_score = None
    for index, team in enumerate(remaining, 5):
        current = score(team)
        if current != last_score:
            rank = index
        standings.append({"rank": rank, "team": labels[team], "position": STAGES[current[0]]})
        last_score = current

    totals = [
        ("Đội tuyển", len(labels)), ("Trận đấu", len(matches)), ("Thành phố", city_count),
        ("Bàn thắng", goals), ("Bàn/trận", goals / len(matches)),
    ]
    return {
        "standings": standings,
        "standingsSource": STANDINGS_SOURCE,
        "totals": [{"label": label, "value": value} for label, value in totals],
        "totalsSource": TOTALS_SOURCE,
        "resultsSource": results_source,
        "leaderboards": [
            {
                **metric,
                "entries": [
                    {"team": labels[row["team_id"]], "player": row["player_label"], "value": row["value"]}
                    for row in metric["entries"]
                ],
            }
            for metric in metrics
        ],
    }
