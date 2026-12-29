# Tác giả: Phạm Đức Khoa
# Id: 24149170
# Lần truy cập cuối: 29/12/2026
# Nội dung: Tính chỉ số cầu thủ, trung bình nhóm và thứ hạng theo vị trí

from bisect import bisect_left
from datetime import date

FINAL_DATE = date(2026, 7, 19)
RADAR_MINUTES = 90
RANK_MINUTES = 180
OUTFIELD_POSITIONS = ("Defender", "Midfielder", "Forward")
PLAYER_FIELDS = (
    "id", "name", "teamCode", "teamName", "teamLabel", "position", "jerseyNumber",
    "birthDate", "photoUrl", "flagUrl",
)
TOTALS = (
    "Goals", "Assists", "AttemptAtGoal", "AttemptAtGoalOnTarget", "XG",
    "Passes", "PassesCompleted", "GoalkeeperSaves", "YellowCards", "RedCards",
)
PASSING = (
    ("PassesCompleted", "Chuyền đúng"),
    ("passAccuracy", "Tỷ lệ chuyền đúng"),
    ("LinebreaksAttemptedCompleted", "Đưa bóng xuyên tuyến"),
)
GOALKEEPING = (
    ("GoalkeeperSaves", "Cứu thua"),
    ("GoalkeeperDefensiveActionsInsidePenaltyArea", "Can thiệp trong vòng cấm"),
    ("GoalkeeperDefensiveActionsOutsidePenaltyArea", "Can thiệp ngoài vòng cấm"),
)
GROUPS = {
    "outfield": (
        ("attack", "Tấn công", (
            ("Goals", "Bàn thắng"),
            ("XG", "Bàn kỳ vọng (xG)"),
            ("AttemptAtGoal", "Cú sút"),
            ("Assists", "Kiến tạo"),
            ("NumberOfShotEndingSequences", "Góp vào pha dứt điểm"),
            ("TakeOnsCompleted", "Rê qua người"),
        )),
        ("passing", "Chuyền bóng", PASSING + (
            ("CompletedBallProgressions", "Đưa bóng lên phía trước"),
        )),
        ("offBall", "Nhận bóng và gây áp lực", (
            ("ReceptionsUnderPressure", "Nhận bóng khi bị ép"),
            ("DefensivePressuresApplied", "Gây áp lực"),
            ("ForcedTurnovers", "Buộc mất bóng"),
        )),
        ("physical", "Thể lực", (
            ("distanceKm", "Quãng đường"),
            ("Sprints", "Lượt bứt tốc"),
            ("TopSpeed", "Tốc độ tối đa"),
        )),
    ),
    "goalkeeper": (
        ("goalkeeping", "Trấn giữ khung thành", GOALKEEPING),
        ("passing", "Chuyền bóng", PASSING),
    ),
}
AXES = {
    "outfield": (
        "XG", "NumberOfShotEndingSequences", "TakeOnsCompleted", "ReceptionsUnderPressure",
        "PassesCompleted", "LinebreaksAttemptedCompleted", "DefensivePressuresApplied", "ForcedTurnovers",
    ),
    "goalkeeper": tuple(key for key, _ in GOALKEEPING + PASSING),
}
UNITS = {"passAccuracy": "percent", "distanceKm": "km90", "TopSpeed": "kmh"}


def merge_players(dataset):
    players = {}
    for group in dataset["groups"]:
        for row in group["rows"]:
            player_id = str(row["id"])
            if player_id not in players:
                players[player_id] = {**dict.fromkeys(PLAYER_FIELDS), "values": {}}
            player = players[player_id]
            for field in PLAYER_FIELDS:
                if player[field] is None:
                    player[field] = row.get(field)
            values = player["values"]
            for key, value in row["values"].items():
                if value is not None or key not in values:
                    values[key] = value
    for player in players.values():
        values = player["values"]
        if values.get("Passes") and values.get("PassesCompleted") is not None:
            values.setdefault("passAccuracy", 100 * values["PassesCompleted"] / values["Passes"])
    return players


def age_at_final(birth_date):
    if not birth_date:
        return None
    birth = date.fromisoformat(birth_date)
    before_birthday = (FINAL_DATE.month, FINAL_DATE.day) < (birth.month, birth.day)
    return FINAL_DATE.year - birth.year - before_birthday


def sample_for(minutes):
    if minutes <= 0:
        return "none"
    if minutes < RADAR_MINUTES:
        return "totals"
    if minutes < RANK_MINUTES:
        return "limited"
    return "full"


def player_value(key, values):
    value = values.get(key)
    if value is None or key in ("passAccuracy", "TopSpeed"):
        return value
    return value * 90 / values["TimePlayed"]


def group_average(key, played):
    rows = [row for row in played if row.get(key) is not None]
    if key == "TopSpeed":
        speeds = [row[key] for row in rows if row["TimePlayed"] >= RANK_MINUTES]
        return sum(speeds) / len(speeds) if speeds else None
    if key == "passAccuracy":
        rows = [row for row in rows if row.get("Passes") and row.get("PassesCompleted") is not None]
        passes = sum(row["Passes"] for row in rows)
        return 100 * sum(row["PassesCompleted"] for row in rows) / passes if passes else None
    minutes = sum(row["TimePlayed"] for row in rows)
    return sum(row[key] for row in rows) * 90 / minutes if minutes else None


def quantile(ordered, fraction):
    if not ordered:
        return None
    index = fraction * (len(ordered) - 1)
    left = int(index)
    right = min(left + 1, len(ordered) - 1)
    return ordered[left] + (index - left) * (ordered[right] - ordered[left])


def radar(values, scales):
    result = {}
    for key, scale in scales.items():
        value = values[key]
        low, high = scale["low"], scale["high"]
        if value is None or low == high:
            result[key] = None
        else:
            result[key] = max(0, min(100, 100 * (value - low) / (high - low)))
    return result


def ranked_values(ranked, key):
    return sorted(player["values"][key] for player in ranked if player["values"][key] is not None)


def rank_position(players, keys):
    ranked = [player for player in players if player["sample"] == "full"]
    for player in players:
        player["peers"] = len(ranked)
    for key in keys:
        ordered = ranked_values(ranked, key)
        for player in ranked:
            value = player["values"][key]
            # Vị trí đầu tiên của điểm bằng nhau là số người có điểm thấp hơn.
            player["percentiles"][key] = (
                100 * bisect_left(ordered, value) // (len(ordered) - 1)
                if value is not None and len(ordered) > 1 else None
            )


def profile_groups(profile, members):
    available = {key for row in members for key, value in row["values"].items() if value is not None}
    groups = []
    for group_id, label, metrics in GROUPS[profile]:
        items = [
            {"key": key, "label": title, "unit": UNITS.get(key, "per90")}
            for key, title in metrics if key in available
        ]
        if items:
            groups.append({"id": group_id, "label": label, "metrics": items})
    return groups


def player_detail(row, profile, keys):
    raw = row["values"]
    minutes = raw.get("TimePlayed") or 0
    sample = sample_for(minutes)
    return {
        **row, "profile": profile, "age": age_at_final(row["birthDate"]),
        "matches": int(raw.get("MatchesPlayed") or 0), "minutes": minutes, "sample": sample,
        "totals": {key: raw.get(key) for key in TOTALS},
        "values": {key: player_value(key, raw) for key in keys} if minutes >= RADAR_MINUTES else None,
        "radar": None, "percentiles": {} if sample == "full" else None,
    }


def group_summary(members, keys, scales):
    played = [row["values"] for row in members if (row["values"].get("TimePlayed") or 0) > 0]
    values = {key: group_average(key, played) for key in keys}
    return {
        "played": len(played), "ranked": sum(row["TimePlayed"] >= RANK_MINUTES for row in played),
        "values": values, "radar": radar(values, scales),
    }


def build_player_analysis(dataset):
    rows = merge_players(dataset)
    profiles = {}
    averages = {}
    players = {}
    missing = dict.fromkeys(
        key for groups in GROUPS.values() for _, _, metrics in groups for key, _ in metrics
    )
    for profile, positions in (("outfield", OUTFIELD_POSITIONS), ("goalkeeper", ("Goalkeeper",))):
        members = [row for row in rows.values() if row["position"] in positions]
        groups = profile_groups(profile, members)
        keys = [metric["key"] for group in groups for metric in group["metrics"]]
        for key in keys:
            missing.pop(key, None)
        details = [player_detail(row, profile, keys) for row in members]
        ranked = [player for player in details if player["sample"] == "full"]

        # Mọi vị trí ngoài sân dùng chung thang, kể cả khi chỉ xem một vị trí.
        axes = [key for key in AXES[profile] if key in keys]
        scales = {}
        for key in axes:
            ordered = ranked_values(ranked, key)
            scales[key] = {"low": quantile(ordered, 0.05), "high": quantile(ordered, 0.95)}
        profiles[profile] = {"groups": groups, "axes": axes, "scales": scales}
        for player in details:
            if player["values"] is not None:
                player["radar"] = radar(player["values"], scales)
            players[str(player["id"])] = player

        if profile == "outfield":
            averages[profile] = group_summary(members, keys, scales)
        for position in positions:
            position_rows = [row for row in members if row["position"] == position]
            averages[position] = group_summary(position_rows, keys, scales)
            rank_position([player for player in details if player["position"] == position], keys)

    summary = {
        "source": dataset["source"],
        "players": {"total": len(players), "played": sum(p["minutes"] > 0 for p in players.values())},
        "thresholds": {"radar": RADAR_MINUTES, "rank": RANK_MINUTES},
        "missingMetrics": list(missing), "profiles": profiles, "averages": averages,
    }
    return summary, players
