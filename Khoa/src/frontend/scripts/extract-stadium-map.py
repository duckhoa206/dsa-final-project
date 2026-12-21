"""Extract section outlines and the field from the existing MetLife SVG export."""

import json
import math
import re
from pathlib import Path
from xml.etree import ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "src" / "assets"
SVG_NS = "http://www.w3.org/2000/svg"
ET.register_namespace("", SVG_NS)
TOKEN = re.compile(r"[MLHVCZ]|-?(?:\d*\.\d+|\d+)")
PARAMETERS = {"M": 2, "L": 2, "H": 1, "V": 1, "C": 6}


def path_bounds(path: str) -> tuple[float, float, float, float]:
    """Bound the absolute points, including the Bézier control points."""
    tokens = iter(TOKEN.findall(path))
    points = []
    x, y = 0.0, 0.0
    for command in tokens:
        if command == "Z":
            continue
        values = [float(next(tokens)) for _ in range(PARAMETERS[command])]
        if command == "H":
            x = values[0]
        elif command == "V":
            y = values[0]
        else:
            points.extend(zip(values[::2], values[1::2]))
            x, y = values[-2:]
        points.append((x, y))
    xs, ys = zip(*points)
    return min(xs), min(ys), max(xs), max(ys)


def main() -> None:
    source = ET.parse(ASSETS / "stadium-map.svg").getroot()
    seating = source.find(".//*[@id='seating-sections']")
    field = source.find(".//*[@id='FIELD']")
    if seating is None or field is None:
        raise ValueError("Missing seating-sections or FIELD in the stadium export")

    width, height = (int(source.attrib[key]) for key in ("width", "height"))
    sections = []
    for shape in seating:
        number = shape.attrib["id"].removeprefix("section-").rsplit("-", 1)[0]
        outline = shape.attrib["d"]
        left, top, right, bottom = path_bounds(outline)
        x, y = round((left + right) / 2, 2), round((top + bottom) / 2, 2)
        vertical_label = right - left < 15 and (bottom - top) > 1.25 * (right - left)
        rotation = round(math.degrees(math.atan2(y - height / 2, x - width / 2))) + 90
        sections.append(dict(number=number, outline=outline, x=x, y=y, rotation=rotation % 180, verticalLabel=vertical_label))

    data = dict(width=width, height=height, sections=sections)
    (ASSETS / "stadium-sections.json").write_text(
        json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n",
        encoding="utf-8",
    )
    field_svg = ET.Element(f"{{{SVG_NS}}}svg", {
        "width": str(width), "height": str(height), "viewBox": source.attrib["viewBox"],
    })
    field_svg.append(field)
    ET.ElementTree(field_svg).write(ASSETS / "stadium-field.svg", encoding="utf-8")


if __name__ == "__main__":
    main()
