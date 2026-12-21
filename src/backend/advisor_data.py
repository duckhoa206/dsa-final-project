# Tác giả: Phạm Đức Khoa
# Id: 24149170
# Lần truy cập cuối: 20/12/2026
# Nội dung: Nguồn dữ liệu, giới hạn gọi và phiếu hỗ trợ

import re
import unicodedata
from collections import OrderedDict, deque
from contextlib import closing
from time import monotonic
from uuid import uuid4

from catalog import FINAL, connect, rows


RULES = (
    ("Nội quy MetLife", ("noi quy", "quy dinh", "tui", "cam mang", "hanh ly", "do an"),
     "Hành lý lớn, túi không trong suốt và đồ có cán cứng bị hạn chế trên phương tiện chính thức đến sân. Xem nội quy sự kiện trước khi đi.",
     "https://nynjfwc26.com/faq/"),
    ("Sơ đồ MetLife", ("so do", "ban do", "khan dai", "cua vao", "loi vao"),
     "Mở sơ đồ MetLife ở tab Đặt vé. Các phân khu hiển thị theo số trên sơ đồ của bản demo.",
     "https://www.metlifestadium.com/events-tickets/seating-charts"),
)


def normalize(value: str) -> str:
    value = unicodedata.normalize("NFD", value.casefold().replace("đ", "d"))
    return " ".join(re.findall(r"[a-z0-9]+", "".join(c for c in value if not unicodedata.combining(c))))


def retrieve_reference(question: str, matches: list[dict]) -> dict | None:
    """Retrieve one matching document from the small public knowledge base."""
    for title, terms, answer, url in RULES:
        if any(re.search(rf"\b{term}\b", question) for term in terms):
            return {"title": title, "answer": answer, "url": url, "action": "map" if title.startswith("Sơ đồ") else None}
    if re.search(r"\b(lich thi dau|lich tran|khi nao da|bao gio da|may gio da|chung ket luc nao|chung ket ngay nao|da o dau|tran nao)\b", question):
        final = next((row for row in matches if row["number"] == FINAL), None)
        if final:
            return {"title": "Lịch trận chung kết", "answer":
                    f"{final['home']} – {final['away']}, ngày {final['date']} theo lịch địa phương, "
                    f"tại {final['stadium']}. Xem Lịch thi đấu để tra các trận khác.", "action": "schedule"}
    return None


def read_offers(path) -> dict:
    with closing(connect(path)) as db:
        offers = rows(db, """
            SELECT o.section_id AS sectionId, o.price_cents AS priceCents,
                   s.section_number AS stadiumSection, s.row_name AS row
            FROM ticket_offers o JOIN seats s ON s.id = o.seat_id
            WHERE o.match_number = ?
        """, (FINAL,))
    return {row["sectionId"]: row for row in offers}


class RequestLimits:
    def __init__(self):
        self.windows: OrderedDict[str, deque[float]] = OrderedDict()

    def allow(self, scope: str, ip: str, session: str | None, limit: int, period: int) -> bool:
        now = monotonic()
        keys = [(f"{scope}:ip:{ip}", limit * 2)]
        if session:
            keys.append((f"{scope}:session:{session}", limit))
        windows = []
        for key, maximum in keys:
            window = self.windows.setdefault(key, deque())
            self.windows.move_to_end(key)
            while window and window[0] <= now - period:
                window.popleft()
            if len(window) >= maximum:
                return False
            windows.append(window)
        while len(self.windows) > 4096:
            self.windows.popitem(last=False)
        for window in windows:
            window.append(now)
        return True


def create_support_ticket(path, session_id: str, topic: str, transaction_id: str | None):
    code = uuid4().hex
    with closing(connect(path)) as db, db:
        # Idempotent per support topic and transaction in a browser session.
        db.execute("""
            CREATE TABLE IF NOT EXISTS support_tickets (
                code TEXT PRIMARY KEY, session_id TEXT NOT NULL,
                topic TEXT NOT NULL, transaction_id TEXT NOT NULL,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                UNIQUE (session_id, topic, transaction_id)
            )
        """)
        transaction = transaction_id or ""
        db.execute("""INSERT INTO support_tickets (code, session_id, topic, transaction_id)
                      VALUES (?, ?, ?, ?) ON CONFLICT(session_id, topic, transaction_id) DO NOTHING""",
                   (code, session_id, topic, transaction))
        row = db.execute("""SELECT code, created_at FROM support_tickets
                            WHERE session_id = ? AND topic = ? AND transaction_id = ?""",
                         (session_id, topic, transaction)).fetchone()
        return dict(row)
