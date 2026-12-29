#!/usr/bin/env python3
# Tác giả: Phạm Đức Khoa
# Id: 24149170
# Lần truy cập cuối: 29/12/2026
# Nội dung: Nhập số liệu và ảnh World Cup 2026 từ dữ liệu công khai của FIFA.

"""Create the local FIFA bundle consumed by the SQLite importer."""

import argparse
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
import re
from tempfile import NamedTemporaryFile, TemporaryDirectory
from urllib.error import URLError
from urllib.parse import urlparse
from urllib.request import Request, urlopen

from tournament_overview import build_overview

SEASON = "285023"
SITE = "/en/tournaments/mens/worldcup/canadamexicousa2026/statistics"
CONTENT = "https://cxm-api.fifa.com/fifaplusweb/api"
DATA = f"https://fdh-api.fifa.com/v1/stats/season/{SEASON}"
FIFA = "https://api.fifa.com/api/v3"
DEFAULT_BUNDLE = Path(__file__).resolve().parents[1] / ".local/fifa/bundle.json"
CATALOG_DATA = Path(__file__).resolve().parents[1] / "catalog_data"
CALENDAR_URL = f"{FIFA}/calendar/matches?idCompetition=17&idSeason={SEASON}&count=200&language=en"
FIXTURE_SOURCE = "https://github.com/openfootball/worldcup.json/blob/master/2026/worldcup.json"
CALENDAR_STAGES = {
    "First Stage": "Vòng bảng",
    "Round of 32": "Vòng 32 đội",
    "Round of 16": "Vòng 16 đội",
    "Quarter-final": "Tứ kết",
    "Semi-final": "Bán kết",
    "Bronze final": "Tranh hạng ba",
    "Final": "Chung kết",
}
GROUPS = {
    "top_scorer": "Chiếc giày vàng",
    "attack": "Tấn công",
    "distribution": "Phân phối bóng",
    "defending": "Phòng ngự",
    "discipline": "Kỷ luật",
    "goalkeeping": "Thủ môn",
    "movement": "Di chuyển",
    "physical": "Thể lực",
}
# FIFA CMS glossary label, its public FDH metric or a documented calculation,
# and the display label for the Vietnamese statistics dashboard.
GLOSSARY = {
    "Goals": ("Goals", "Bàn thắng"),
    "Assists": ("Assists", "Kiến tạo"),
    "Minutes Played": ("TimePlayed", "Số phút thi đấu"),
    "Attempts At Goal": ("AttemptAtGoal", "Cú sút"),
    "Attempts On Target": ("AttemptAtGoalOnTarget", "Cú sút trúng đích"),
    "Attempt At Goal On Target Acc (%)": ("shotAccuracy", "Tỷ lệ sút trúng đích (%)"),
    "Attempt At Goal Conv. Rate (%)": ("shotConversion", "Tỷ lệ chuyển hóa cú sút (%)"),
    "Attempt Ending Sequences": ("NumberOfShotEndingSequences", "Chuỗi bóng kết thúc bằng cú sút"),
    "xG": ("XG", "Bàn thắng kỳ vọng (xG)"),
    "xG Efficiency (%)": ("xgEfficiency", "Hiệu suất ghi bàn so với xG (%)"),
    "Goals Conceded": ("GoalsConceded", "Bàn thua"),
    "Corners": ("Corners", "Phạt góc"),
    "Possession Control": ("possessionPercent", "Kiểm soát bóng (%)"),
    "Passes": ("Passes", "Đường chuyền"),
    "Passing Accuracy": ("passAccuracy", "Chuyền chính xác (%)"),
    "Crosses": ("Crosses", "Quả tạt"),
    "Crossing Accuracy": ("crossAccuracy", "Tạt bóng chính xác (%)"),
    "Defensive Linebreaks Attempted": ("LinebreaksAttemptedDefensiveLine", "Lần tìm cách vượt tuyến phòng ngự"),
    "Defensive Linebreaks Acc (%)": ("defensiveBreakAccuracy", "Vượt tuyến phòng ngự thành công (%)"),
    "Switches of Play Completed": ("CompletedSwitchesOfPlay", "Đổi cánh thành công"),
    "Switches of Play Attempted": ("AttemptedSwitchesOfPlay", "Lần tìm cách đổi cánh"),
    "Switches of Play Acc (%)": ("switchAccuracy", "Đổi cánh thành công (%)"),
    "Forced Turnovers": ("ForcedTurnovers", "Lần buộc đối thủ mất bóng"),
    "Ball Recovery Time": ("BallRecoveryTime", "Thời gian thu hồi bóng (giây)"),
    "Own Goals": ("OwnGoals", "Phản lưới nhà"),
    "Defensive Pressures Applied": ("DefensivePressuresApplied", "Lần gây áp lực phòng ngự"),
    "Defensive Pressures Directly Applied": ("DirectDefensivePressuresApplied", "Lần gây áp lực trực tiếp"),
    "Fouls Against": ("FoulsAgainst", "Lỗi đã phạm"),
    "Fouls For": ("FoulsFor", "Lỗi được hưởng"),
    "Yellow Cards": ("YellowCards", "Thẻ vàng"),
    "Red Cards": ("DirectRedCards", "Thẻ đỏ trực tiếp"),
    "Indirect Red Cards": ("IndirectRedCards", "Thẻ đỏ do hai thẻ vàng"),
    "Offsides": ("Offsides", "Việt vị"),
    "Clean Sheets": ("CleanSheets", "Trận giữ sạch lưới"),
    "Goalkeeper Goal Preventions": ("GoalkeeperSaves", "Pha cứu thua"),
    "Goalkeeper Actions Inside the Penalty Area": ("GoalkeeperDefensiveActionsInsidePenaltyArea", "Pha phòng ngự trong vòng cấm"),
    "Goalkeeper Actions Outside the Penalty Area": ("GoalkeeperDefensiveActionsOutsidePenaltyArea", "Pha phòng ngự ngoài vòng cấm"),
    "Offers To Receive": ("OffersToReceiveTotal", "Lần di chuyển mở hướng nhận bóng"),
    "Offers In Behind": ("OffersToReceiveInBehind", "Mở hướng nhận bóng sau hàng thủ"),
    "Offers In Between": ("OffersToReceiveInBetween", "Mở hướng nhận bóng giữa các tuyến"),
    "Offers In Front": ("OffersToReceiveInFront", "Mở hướng nhận bóng trước hàng thủ"),
    "Offers Inside Team Shape": ("OffersToReceiveInside", "Mở hướng nhận bóng trong khối đội hình"),
    "Offers Outside Team Shape": ("OffersToReceiveOutside", "Mở hướng nhận bóng ngoài khối đội hình"),
    "Receptions In Behind": ("ReceptionsInBehind", "Lần nhận bóng sau hàng thủ"),
    "Receptions Between Midfield And Defensive Line": ("ReceptionsBetweenMidfieldAndDefensiveLine", "Lần nhận bóng giữa tuyến giữa và hàng thủ"),
    "Receptions Under Pressure": ("ReceptionsUnderPressure", "Lần nhận bóng dưới áp lực"),
    "Player Involvements": ("NumberOfInvolvements", "Lượt tham gia tình huống"),
    "Average Speed (km/h)": ("AvgSpeed", "Tốc độ trung bình (km/h)"),
    "High Speed Running": ("SpeedRuns", "Lượt chạy tốc độ cao"),
    "Sprints": ("Sprints", "Lượt bứt tốc"),
    "Top Speed (km/h)": ("TopSpeed", "Tốc độ tối đa (km/h)"),
    "Total Distance (km)": ("distanceKm", "Tổng quãng đường (km)"),
}
RATIOS = {
    "shotAccuracy": ("AttemptAtGoalOnTarget", "AttemptAtGoal"),
    "shotConversion": ("Goals", "AttemptAtGoal"),
    "xgEfficiency": ("Goals", "XG"),
    "passAccuracy": ("PassesCompleted", "Passes"),
    "crossAccuracy": ("CrossesCompleted", "Crosses"),
    "defensiveBreakAccuracy": ("LinebreaksAttemptedDefensiveLineCompleted", "LinebreaksAttemptedDefensiveLine"),
    "switchAccuracy": ("CompletedSwitchesOfPlay", "AttemptedSwitchesOfPlay"),
}
# Additional public FDH fields related to the corresponding FIFA tab.
EXTRAS = {
    "attack": ("Goals", "PenaltiesScored", "Penalties", "AttemptAtGoalOffTarget",
               "AttemptAtGoalBlocked", "AttemptAtGoalInsideThePenaltyArea", "AttemptAtGoalOutsideThePenaltyArea",
               "HeadedAttemptAtGoal", "GoalsInsideThePenaltyArea", "GoalsOutsideThePenaltyArea",
               "GoalsFromDirectFreeKicks", "TakeOnsCompleted"),
    "distribution": ("PassesCompleted", "CrossesCompleted", "AttemptedBallProgressions",
                     "CompletedBallProgressions", "LinebreaksAttempted", "LinebreaksAttemptedCompleted",
                     "DirectFreeKicks", "IndirectFreeKicks", "ThrowIns"),
    "defending": ("ForcedTurnovers", "AttemptAtGoalAgainstOnTarget", "CleanSheets"),
    "discipline": ("RedCards", "FreeKicks"),
    "goalkeeping": ("GoalkeeperSaves", "GoalkeeperSavesOnTarget", "GoalKicks"),
    "movement": ("ReceivedOffersToReceive", "ReceptionsUnderDirectPressure", "ReceptionsUnderIndirectPressure",
                 "ReceptionsUnderNoPressure", "NumberOfPossessionSequences"),
    "physical": ("DistanceWalking", "DistanceJogging", "DistanceHighSpeedRunning",
                 "DistanceHighSpeedSprinting", "DistanceLowSpeedSprinting", "MatchesPlayed", "TimePlayed"),
}
EXTRA_LABELS = {
    "PenaltiesScored": "Bàn thắng từ phạt đền",
    "Penalties": "Quả phạt đền",
    "AttemptAtGoalOffTarget": "Cú sút chệch đích",
    "AttemptAtGoalBlocked": "Cú sút bị chặn",
    "AttemptAtGoalInsideThePenaltyArea": "Cú sút trong vòng cấm",
    "AttemptAtGoalOutsideThePenaltyArea": "Cú sút ngoài vòng cấm",
    "HeadedAttemptAtGoal": "Cú đánh đầu",
    "GoalsInsideThePenaltyArea": "Bàn thắng trong vòng cấm",
    "GoalsOutsideThePenaltyArea": "Bàn thắng ngoài vòng cấm",
    "GoalsFromDirectFreeKicks": "Bàn thắng từ đá phạt trực tiếp",
    "TakeOnsCompleted": "Rê bóng qua người",
    "PassesCompleted": "Đường chuyền thành công",
    "CrossesCompleted": "Quả tạt thành công",
    "AttemptedBallProgressions": "Lần đưa bóng tiến lên",
    "CompletedBallProgressions": "Lần đưa bóng tiến lên thành công",
    "LinebreaksAttempted": "Lần tìm cách vượt tuyến",
    "LinebreaksAttemptedCompleted": "Lần vượt tuyến thành công",
    "DirectFreeKicks": "Quả đá phạt trực tiếp",
    "IndirectFreeKicks": "Quả đá phạt gián tiếp",
    "ThrowIns": "Quả ném biên",
    "AttemptAtGoalAgainstOnTarget": "Cú sút trúng đích của đối phương",
    "RedCards": "Tổng số thẻ đỏ",
    "FreeKicks": "Quả đá phạt",
    "GoalkeeperSavesOnTarget": "Pha cản cú sút trúng đích",
    "GoalKicks": "Quả phát bóng",
    "ReceivedOffersToReceive": "Lần nhận bóng từ tình huống mở hướng",
    "ReceptionsUnderDirectPressure": "Lần nhận bóng dưới áp lực trực tiếp",
    "ReceptionsUnderIndirectPressure": "Lần nhận bóng dưới áp lực gián tiếp",
    "ReceptionsUnderNoPressure": "Lần nhận bóng không bị áp lực",
    "NumberOfPossessionSequences": "Chuỗi kiểm soát bóng",
    "DistanceWalking": "Quãng đường đi bộ (m)",
    "DistanceJogging": "Quãng đường chạy nhẹ (m)",
    "DistanceHighSpeedRunning": "Quãng đường chạy tốc độ cao (m)",
    "DistanceHighSpeedSprinting": "Quãng đường bứt tốc cao (m)",
    "DistanceLowSpeedSprinting": "Quãng đường bứt tốc thấp (m)",
    "MatchesPlayed": "Số trận thi đấu",
}
IMAGE_HOSTS = {"api.fifa.com", "digitalhub.fifa.com", "img.fifa.com"}
IMAGE_LIMIT = 12 * 1024 * 1024
# Ảnh FIFA là ảnh toàn thân. Tải bản rộng 640 px rồi cắt đầu và vai cho khung tròn trên web.
PORTRAIT_SOURCE = "?io=transform:fit,width:640&quality=85"
PORTRAIT_SIZE = 192


def write_file(path, body):
    path.parent.mkdir(parents=True, exist_ok=True)
    with NamedTemporaryFile(dir=path.parent, delete=False) as temp:
        temp.write(body)
    Path(temp.name).replace(path)


def get_bytes(url, cache_path, offline, limit):
    if cache_path.is_file():
        return cache_path.read_bytes()
    if offline:
        raise FileNotFoundError(cache_path)
    request = Request(url, headers={"User-Agent": "DSA230179-WorldCup-Statistics/1.0"})
    with urlopen(request, timeout=15) as response:
        body = response.read(limit + 1)
    if not body or len(body) > limit:
        raise ValueError(f"Unexpected download size: {url}")
    return body


def read_json(url, path, offline):
    body = get_bytes(url, path, offline, IMAGE_LIMIT)
    result = json.loads(body)
    if not path.is_file():
        write_file(path, body)
    return result


def tournament_overview(cache, offline):
    local = {
        name: json.loads((CATALOG_DATA / f"{name}.json").read_bytes())
        for name in ("matches", "teams", "stadiums", "metrics")
    }
    calendar_path = cache / "calendar.json"
    try:
        calendar = json.loads(get_bytes(CALENDAR_URL, calendar_path, offline, IMAGE_LIMIT))
    except (FileNotFoundError, URLError, TimeoutError) as error:
        print(f"Lịch FIFA chưa tải được ({error}). Dùng lịch đã đối chiếu trong danh mục.")
        return build_overview(local["matches"], len(local["stadiums"]), local["teams"], local["metrics"], FIXTURE_SOURCE)

    matches = [
        {
            "number": match["MatchNumber"],
            "stage": CALENDAR_STAGES[description(match["StageName"])],
            "home_id": match["Home"]["IdCountry"],
            "away_id": match["Away"]["IdCountry"],
            "home_goals": match["HomeTeamScore"],
            "away_goals": match["AwayTeamScore"],
            "home_penalties": match["HomeTeamPenaltyScore"],
            "away_penalties": match["AwayTeamPenaltyScore"],
        }
        for match in calendar["Results"]
    ]
    cities = {match["Stadium"]["IdCity"] for match in calendar["Results"]}
    overview = build_overview(matches, len(cities), local["teams"], local["metrics"], CALENDAR_URL)
    if not calendar_path.is_file():
        write_file(calendar_path, json.dumps(calendar, ensure_ascii=False).encode())
    return overview


def dictionary(data):
    """Use FDH primary entries when the same metric occurs in both channels."""
    values = {}
    for key, value, primary in data:
        if primary or key not in values:
            values[key] = value
    for output, (numerator, denominator) in RATIOS.items():
        divisor = values.get(denominator)
        values[output] = 100 * values[numerator] / divisor if divisor and numerator in values else None
    for output, metric, multiplier in (
        ("possessionPercent", "Possession", 100),
        ("distanceKm", "TotalDistance", 0.001),
    ):
        values[output] = values[metric] * multiplier if metric in values else None
    return values


def description(items):
    return items[0]["Description"] if items else ""


def roster(cache, offline, workers):
    teams = read_json(
        f"{FIFA}/competitions/teams/{SEASON}?language=en", cache / "teams.json", offline,
    )["Results"]

    def team_squad(team):
        team_id = team["IdTeam"]
        code = team["IdCountry"]
        team_name = description(team["Name"])
        flag_url = f"{FIFA}/picture/flags-sq-2/{code}"
        rows = read_json(
            f"{FIFA}/teams/{team_id}/squad?idCompetition=17&idSeason={SEASON}&language=en",
            cache / "squad" / f"{team_id}.json", offline,
        )["Players"]
        shared = {"teamCode": code, "teamName": team_name, "flag": flag_url}
        players = [{
            **shared, "id": row["IdPlayer"], "name": description(row["PlayerName"]),
            "photo": (row.get("PlayerPicture") or {}).get("PictureUrl"),
            "jerseyNumber": row.get("JerseyNum"), "birthDate": (row.get("BirthDate") or "")[:10] or None,
            "position": description(row.get("RealPositionLocalized")),
        } for row in rows]
        return {**shared, "id": team_id, "name": team_name}, players

    with ThreadPoolExecutor(workers) as pool:
        squads = list(pool.map(team_squad, teams))
    return [team for team, _ in squads], [row for _, players in squads for row in players]


def asset_format(body):
    if body.startswith(b"\x89PNG\r\n\x1a\n"):
        return "png"
    if body.startswith(b"\xff\xd8\xff"):
        return "jpeg"
    if body[:4] == b"RIFF" and body[8:12] == b"WEBP":
        return "webp"
    if body.startswith((b"GIF87a", b"GIF89a")):
        return "gif"
    raise ValueError("Unexpected image format")


def portrait_box(picture):
    """Ô vuông quanh đầu và vai, tính theo phần không trong suốt của ảnh đã tách nền."""
    mask = picture.getchannel("A").point(lambda value: 255 if value > 40 else 0)
    bounds = mask.getbbox()
    if bounds is None or bounds == (0, 0, *picture.size):
        side = min(picture.size)
        left = (picture.width - side) // 2
        return left, 0, left + side, side
    left, top, right, bottom = bounds
    height = bottom - top
    head = mask.crop((0, top, picture.width, top + max(1, height // 10))).getbbox()
    center = (head[0] + head[2]) / 2 if head else (left + right) / 2
    # Ảnh toàn thân cao gấp hơn hai lần bề ngang, ảnh nửa người thì lấy khung lớn hơn.
    side = height * (0.23 if height > 2 * (right - left) else 0.45)
    start = top - side * 0.08
    return round(center - side / 2), round(start), round(center + side / 2), round(start + side)


def shrink(body, image_module):
    with image_module.open(BytesIO(body)) as picture:
        picture = picture.convert("RGBA")
        picture = picture.crop(portrait_box(picture)).resize((PORTRAIT_SIZE, PORTRAIT_SIZE), image_module.LANCZOS)
        small = BytesIO()
        picture.save(small, format="WEBP", quality=86, method=4)
        return small.getvalue()


def collect_assets(urls, output, cache, options, image_module):
    def save(url):
        address = urlparse(url)
        if address.scheme != "https" or address.hostname not in IMAGE_HOSTS:
            return url, None, "unexpected asset URL"
        portrait = bool(image_module) and address.hostname == "digitalhub.fifa.com"
        download = url + PORTRAIT_SOURCE if portrait else url
        path = cache / "assets" / (sha256(download.encode()).hexdigest() + ".body")
        try:
            body = get_bytes(download, path, options.offline, IMAGE_LIMIT)
            kind = asset_format(body)
            if not path.exists():
                write_file(path, body)
            if portrait:
                body, kind = shrink(body, image_module), "webp"
            key = sha256(body).hexdigest()
            relative_path = f"assets/{key}.{kind}"
            if not (output / relative_path).is_file():
                write_file(output / relative_path, body)
            return url, (key, {"path": relative_path, "source": url, "contentType": f"image/{kind}"}), None
        except (OSError, ValueError) as error:
            return url, None, str(error)

    assets = {}
    linked = {}
    failures = []
    with ThreadPoolExecutor(options.workers) as pool:
        for index, (url, asset, error) in enumerate(pool.map(save, sorted(urls)), 1):
            if asset:
                key, metadata = asset
                assets.setdefault(key, metadata)
                linked[url] = key
            else:
                failures.append({"source": url, "error": error})
            if index % 100 == 0:
                print(f"Ảnh đã xử lý: {index}/{len(urls)}", flush=True)
    return assets, linked, failures


def make_groups(group_config, records, statistics):
    labels = {**EXTRA_LABELS, **{metric: label for metric, label in GLOSSARY.values()}}
    available = {key for values in statistics.values() for key, value in values.items() if value is not None}
    result = []
    for group in group_config["stats"]:
        group_id = group["mainStat"]
        category = group_id.split("_", 1)[1]
        columns = {}
        for item in group.get("glossary", []):
            match = re.match(r"__([^_]+)__", item.get("value", ""))
            if not match:
                continue
            title = match[1]
            key, label = GLOSSARY.get(title, (title, title))
            columns[key] = {"key": key, "label": label}
        for key in EXTRAS.get(category, ()):
            if key in available and key not in columns:
                columns[key] = {"key": key, "label": labels[key]}
        rows = []
        for record in records:
            values = statistics.get(record["id"], {})
            rows.append({
                **record,
                "values": {key: values.get(key) for key in columns},
            })
        if category == "top_scorer":
            rows.sort(key=lambda row: (
                -(row["values"].get("Goals") or 0), -(row["values"].get("Assists") or 0),
                row["values"].get("TimePlayed") or 0, row["name"],
            ))
        elif columns:
            first_column = next(iter(columns))
            rows.sort(key=lambda row: (
                row["values"][first_column] is None,
                -(row["values"][first_column] or 0),
                row["name"],
            ))
        result.append({
            "id": group_id, "label": GROUPS.get(category, group["title"].strip()),
            "columns": list(columns.values()), "rows": rows,
        })
    return result


def refresh_photos(options, cache, image_module):
    """Làm lại ảnh cầu thủ trong bundle đã tải, giữ nguyên số liệu và cờ."""
    bundle = json.loads(options.output.read_bytes())
    rows = [row for group in bundle["datasets"]["player"]["groups"] for row in group["rows"] if row.get("photo")]
    sources = {row["photo"]: bundle["assets"][row["photo"]]["source"] for row in rows}
    assets, linked, failures = collect_assets(set(sources.values()), options.output.parent, cache, options, image_module)
    if failures:
        raise SystemExit(f"{len(failures)} ảnh tải lỗi, bundle cũ được giữ nguyên. Chạy lại để tải tiếp.")
    for row in rows:
        row["photo"] = linked[sources[row["photo"]]]
    for digest in sources:
        bundle["assets"].pop(digest, None)
    bundle["assets"].update(assets)
    write_file(options.output, json.dumps(bundle, ensure_ascii=False, separators=(",", ":")).encode() + b"\n")
    print(f"{len(assets)} ảnh cầu thủ đã làm lại · {options.output}")


def reuse_assets(bundle, kind, records):
    """Gắn lại ảnh và cờ theo mã dòng trong từng loại bảng."""
    fields = ("flag", "photo")
    previous = {}
    groups = bundle["datasets"].get(kind, {}).get("groups", [])
    record_ids = {record["id"] for record in records}
    for group in groups:
        for row in group["rows"]:
            row_id = row["id"]
            links = previous.setdefault(row_id, dict.fromkeys(fields))
            for field in fields:
                digest = row.get(field)
                if not digest:
                    continue
                if (row_id not in record_ids or digest not in bundle["assets"]
                        or links[field] not in (None, digest)):
                    label = "cờ" if field == "flag" else "ảnh"
                    raise SystemExit(f"Không gắn lại được {label} cũ cho {kind} mã {row_id}.")
                links[field] = digest
    for record in records:
        if record["id"] not in previous:
            raise SystemExit(f"Mã {kind} mới {record['id']} chưa có trong bundle cũ.")
    return [{**record, **previous[record["id"]]} for record in records]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=DEFAULT_BUNDLE, help="Path of bundle.json")
    parser.add_argument("--cache-dir", type=Path, help="Use a separate cache for all FIFA responses")
    parser.add_argument("--workers", type=int, default=8)
    parser.add_argument("--offline", action="store_true", help="Only read previously downloaded responses")
    parser.add_argument("--full-size", action="store_true", help="Store the original player images")
    parser.add_argument("--photos-only", action="store_true", help="Only rebuild player photos in an existing bundle")
    parser.add_argument("--no-assets", action="store_true", help="Fetch statistics only for testing")
    parser.add_argument("--stats-only", action="store_true", help="Cập nhật số liệu và đội hình, dùng lại ảnh và cờ")
    options = parser.parse_args()
    if not 1 <= options.workers <= 24:
        parser.error("--workers must be between 1 and 24")
    if options.stats_only and (options.photos_only or options.no_assets or options.full_size):
        parser.error("--stats-only không đi cùng --photos-only, --no-assets, --full-size")
    image_module = None
    if not options.stats_only and not options.no_assets and not options.full_size:
        try:
            from PIL import Image as image_module
        except ImportError:
            parser.error("Install Pillow with uv run --with pillow or pass --full-size")
    cache = options.cache_dir or options.output.parent / "cache"
    if options.photos_only:
        if not image_module:
            parser.error("--photos-only cần Pillow và không đi cùng --full-size, --no-assets")
        return refresh_photos(options, cache, image_module)
    bundle = None
    if options.stats_only:
        if not options.output.is_file():
            raise SystemExit(f"Không tìm thấy bundle cũ tại {options.output}.")
        bundle = json.loads(options.output.read_bytes())
        if not options.offline:
            # Dùng cache tạm để tải số liệu mới và giữ cache cũ.
            with TemporaryDirectory() as temporary_cache:
                return rebuild_bundle(options, Path(temporary_cache), image_module, bundle)
    return rebuild_bundle(options, cache, image_module, bundle)


def rebuild_bundle(options, cache, image_module, bundle):
    teams, players = roster(cache, options.offline, options.workers)
    datasets = {}
    for kind, records in (("team", teams), ("player", players)):
        route = f"{SITE}/{kind}-statistics"
        page = read_json(f"{CONTENT}/pages{route}", cache / f"{kind}-page.json", options.offline)
        group_path = next(item["entryEndpoint"] for item in page["sections"] if item["entryType"] == "sectionTopPerformerGroup")
        group = read_json(f"{CONTENT}{group_path}", cache / f"{kind}-group.json", options.offline)
        if str(group["seasonId"]) != SEASON:
            raise ValueError(f"FIFA season changed: {group['seasonId']}")
        upstream = f"{DATA}/{kind}s.json"
        values = read_json(upstream, cache / f"fdh-{kind}s.json", options.offline)
        statistic_rows = {key: dictionary(entries) for key, entries in values.items()}
        player_or_team_ids = {record["id"] for record in records}
        unknown = sorted(statistic_rows.keys() - player_or_team_ids)
        datasets[kind] = (route, upstream, records, group, statistic_rows, unknown)
    if bundle is None:
        urls = {record[field] for record in players + teams for field in ("photo", "flag") if record.get(field)}
        assets, linked, failures = ({}, {}, []) if options.no_assets else collect_assets(
            urls, options.output.parent, cache, options, image_module,
        )
        bundle = {
            "datasets": {}, "assets": assets, "missingAssets": failures,
            "overview": tournament_overview(cache, options.offline),
        }
    rebuilt = {}
    for kind, (route, upstream, records, group, stats, unknown) in datasets.items():
        if options.stats_only:
            records = reuse_assets(bundle, kind, records)
        else:
            records = [{
                **record,
                "flag": linked.get(record.get("flag")),
                "photo": linked.get(record.get("photo")),
            } for record in records]
        groups = make_groups(group, records, stats)
        rebuilt[kind] = {
            "source": f"https://www.fifa.com{route}",
            "statisticsSource": upstream,
            "unmatchedStatisticIds": unknown,
            "groups": groups,
        }
        print(f"{kind}: {len(records)} bản ghi · {len(groups)} tab · {len(unknown)} mã chưa xác minh")
    bundle["datasets"] = rebuilt
    write_file(options.output, json.dumps(bundle, ensure_ascii=False, separators=(",", ":")).encode() + b"\n")
    print(f"{len(bundle['assets'])} asset khác nhau · {len(bundle['missingAssets'])} lỗi tải · {options.output}")


if __name__ == "__main__":
    main()
