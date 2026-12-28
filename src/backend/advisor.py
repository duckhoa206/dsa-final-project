# Tác giả: Phạm Đức Khoa
# Id: 24149170
# Lần truy cập cuối: 28/12/2026
# Nội dung: Tư vấn chọn khu cho đồ án đặt vé

import asyncio
import json
import os
import re
from collections import deque
from time import monotonic
from typing import Literal

import httpx
from pydantic import BaseModel, ConfigDict, field_validator

from advisor_data import normalize, retrieve_reference


class AdvisorQuestion(BaseModel):
    model_config = ConfigDict(extra="forbid")
    question: str
    mode: Literal["local", "gemini"] | None = None

    @field_validator("question")
    @classmethod
    def check_question(cls, value: str) -> str:
        value = value.strip()
        if not 1 <= len(value) <= 300:
            raise ValueError("Câu hỏi cần từ 1 đến 300 ký tự")
        return value


class Section(BaseModel):
    section_id: str
    available: int
    capacity: int


class Inventory(BaseModel):
    sections: list[Section]


POLICIES = {
    "hello": ("Chào bạn!", "Chào bạn! Mình có thể tìm vé còn chỗ, lọc theo ngân sách hoặc hướng dẫn giữ vé."),
    "guidance": ("Tôi cần hướng dẫn đặt vé và chọn vị trí.",
                 "Bạn có thể hỏi về khu còn chỗ, cách đăng ký chờ hoặc thời hạn giữ vé."),
    "arrivals": ("Tôi nên chọn khu nào?",
                 "Chọn một vị trí còn vé bên dưới. Số chỗ được kiểm tra lại khi bạn đặt vé."),
    "queue": ("Tôi làm gì khi khu đã đầy?",
              "Chọn vị trí đã đầy rồi bấm Đăng ký chờ. Khi vé được nhả, người chờ đầu tiên "
              "của chính khu đó được cấp lượt giữ."),
    "expiry": ("Khi nào lượt giữ hết hạn?",
               "Bạn có 5 phút kể từ lúc ghế được giữ. Đồng hồ ở bước Xác nhận cho biết còn bao lâu."),
    "lookup": ("Tôi tra hoặc hủy vé ở đâu?",
               "Mở Tra mã vé và nhập mã giữ. Bạn có thể xem trạng thái, xác nhận hoặc hủy "
               "khi trạng thái cho phép."),
}


SCOPE_REPLY = (
    "Mình là trợ lý của web đặt vé. Mình có thể hướng dẫn đặt vé, "
    "tìm chỗ còn trống, xem giá hoặc giải thích thời hạn giữ ghế."
)


def is_ticket_question(plain: str) -> bool:
    if re.search(r"\b(?:coding|lap trinh|viet code|viet ma nguon|sua code|debug|viet bai|lam bai tap)\b", plain):
        return False
    return bool(re.search(
        r"\b(?:ve|ghe|cho ngoi|khan dai|phan khu|san metlife|tran chung ket|tran dau|"
        r"khu (?:nao|day|o dau|so [0-9]+|[0-9]+[a-z]?)|chon khu|con cho|cho trong|"
        r"hang cho|giu cho|het han|tra ma|xac nhan|thanh toan|ngan sach|usd|vip|premium)\b",
        plain,
    ))


def public_question(question: str, sections: list[Section], section_ids: dict[str, str]) -> tuple[str, str, Section | None, str]:
    plain = normalize(question)
    tokens = set(re.findall(r"[a-z0-9]+", plain))
    # Match public values only when the question explicitly names a section.
    named = re.search(r"\bkhu\s+(?:so\s+)?([a-z0-9-]+)\b", plain)
    target_id = section_ids.get(named[1], named[1]) if named else None
    target = next((section for section in sections if target_id == section.section_id.casefold()), None)
    if re.search(r"het han|bao lau|thoi han|han giu|giu ghe may phut|giu ve may phut", plain):
        intent = "expiry"
    elif re.search(r"xep cho|dang ky cho|hang cho|khu day|da day|het ve|cho ve|danh sach cho|doi ghe", plain):
        intent = "queue"
    elif ("tra" in tokens and tokens & {"ma", "ve"}) or "huy" in tokens or "xac nhan" in plain:
        intent = "lookup"
    elif re.search(r"\b(nen|tu van|so sanh|goi y|phu hop)\b", plain):
        intent = "recommendation"
    elif target or re.search(r"con cho|con ve|ghe trong|cho trong|so ghe|khu nao|dat ve|chon khu|mua ve|gia ve|bao nhieu tien|bao nhieu ve", plain):
        intent = "arrivals"
    elif plain in {"hi", "hello", "chao", "xin chao", "chao ban", "alo"}:
        intent = "hello"
    else:
        intent = "guidance"
    prompt, local_answer = POLICIES["arrivals" if intent == "recommendation" else intent]
    return prompt, local_answer, target, intent


def booking_guide(question: str) -> dict | None:
    if not re.search(
        r"\b(?:cach|huong dan|lam sao|nhu the nao|the nao|cac buoc|quy trinh)\b.*\b(?:dat|mua|giu) ve\b"
        r"|\b(?:dat|mua|giu) ve\b.*\b(?:nhu the nao|the nao|lam sao)\b",
        question,
    ):
        return None
    return result_for(
        "Mình hướng dẫn bạn đặt vé trận chung kết nhé.",
        steps=[
            "Chọn trận đấu. Mở Lịch thi đấu, bật Có đặt vé rồi bấm Chọn trận để đặt vé ở trận chung kết.",
            "Chọn chỗ ngồi. Bấm vào phân khu trên sơ đồ để xem vị trí, hoặc chọn một dòng trong Danh sách vé.",
            "Kiểm tra vé. Xem phân khu, vị trí và giá tham khảo. Khi chọn ghế còn trống, hệ thống giữ ghế trong 5 phút.",
            "Đặt vé. Bấm Tiếp tục rồi Xác nhận vé trước khi đồng hồ hết giờ. Nếu đổi ý, bấm Hủy lượt giữ.",
            "Kiểm tra kết quả. Ở bước Hoàn tất, bấm Tra vé hoặc lưu mã giữ vé để tra lại sau.",
        ],
        reference={"title": "Lịch thi đấu", "action": "schedule"},
    )


def support_topic(question: str) -> str | None:
    candidates = {
        "payment": r"(loi|that bai|da tru tien|treo).*(thanh toan|the|tien)|thanh toan.*(loi|that bai|treo)",
        "seat_conflict": r"trung ghe|ghe bi trung|dat trung",
        "refund": r"hoan ve|hoan tien|doi ve|doi ghe da",
        "group": r"ve doan|ve nhom|dat cho doan|so luong lon",
    }
    return next((topic for topic, pattern in candidates.items() if re.search(pattern, question)), None)


def result_for(answer: str, **details) -> dict:
    return {"mode": "local", "answer": answer, "sections": [], "fallback": None,
            "gemini_note": None, **details}


def preferences(plain: str, raw: str) -> tuple[int, int | None, str | None]:
    quantity = re.search(r"\b([1-9][0-9]?)\s*(?:ve|ghe|cho|nguoi)\b", plain)
    # Accept explicit USD/$ budgets since the catalog displays USD.
    budget = re.search(r"(?<![\d.])(?:\$\s*([0-9]+(?:[.,][0-9]{1,2})?)|([0-9]+(?:[.,][0-9]{1,2})?)\s*(?:USD|\$))", raw, re.I)
    cents = round(float((budget[1] or budget[2]).replace(",", ".")) * 100) if budget else None
    tier = next((label for label in ("vip", "premium", "tieu chuan", "pho thong")
                 if re.search(rf"\b{label}\b", plain)), None)
    return int(quantity[1]) if quantity else 1, cents, tier


TOOL_INSTRUCTIONS = (
    "Bạn phân luồng tư vấn vé. Với đề nghị chọn khu, gọi get_ticket_options. "
    "Nếu nhu cầu chưa rõ, gọi ask_preferences. Ứng dụng sẽ hiển thị dữ liệu đã xác minh."
)
TOOL_DESCRIPTIONS = {
    "get_ticket_options": "Đọc giá và sức chứa công khai. Bộ lọc đã được xác thực bởi ứng dụng.",
    "ask_preferences": "Hỏi khách về hạng vé, số lượng và ngân sách mỗi vé.",
}


class Advisor:
    def __init__(self, client: httpx.AsyncClient):
        self.client = client
        self.key = os.environ.get("GEMINI_API_KEY", "").strip()
        self.model = os.environ.get("GEMINI_MODEL", "").strip()
        self.requests: deque[float] = deque()
        self.in_flight = 0
        self.openrouter_key = os.environ.get("OPENROUTER_API_KEY", "").strip()
        self.openrouter_model = os.environ.get("OPENROUTER_MODEL", "openrouter/free").strip()
        self.openrouter_requests: deque[float] = deque()
        self.openrouter_in_flight = 0
        self.openrouter_retry_at = 0.0

    async def answer(self, query: AdvisorQuestion, inventory: Inventory, section_ids: dict[str, str],
                     offers: dict[str, dict], matches: list[dict] | None = None) -> dict:
        plain = normalize(query.question)
        if topic := support_topic(plain):
            return result_for("Yêu cầu này cần bộ phận hỗ trợ. Bạn có thể tạo phiếu để lưu mã tiếp nhận.",
                              support_topic=topic)
        if reference := retrieve_reference(plain, matches or []):
            return result_for(reference["answer"], reference=reference)
        if not is_ticket_question(plain):
            return result_for(SCOPE_REPLY)

        prompt, local_answer, target, intent = public_question(query.question, inventory.sections, section_ids)
        quantity, budget, tier = preferences(plain, query.question)
        named_number = re.search(r"\bkhu (?:so )?([0-9]+[a-z]?)\b", plain)
        if named_number and not target and intent in {"arrivals", "recommendation"}:
            return result_for("Không tìm thấy khu đó trong danh mục vé đang mở. Bạn có thể xem sơ đồ để chọn khu.")
        if re.search(r"\b(vnd|dong|nghin|trieu)\b", plain) or "₫" in query.question:
            return result_for("Giá trong demo dùng USD. Bạn cho mình ngân sách mỗi vé bằng USD nhé.")
        if tier in {"vip", "premium"}:
            return result_for("Danh mục hiện chỉ có vé tiêu chuẩn. Bạn có thể cho mình số vé và ngân sách USD.")
        if quantity >= 10:
            return result_for("Đơn từ 10 vé cần hỗ trợ đặt đoàn.", support_topic="group")
        if intent == "guidance" and (quantity > 1 or budget is not None or tier):
            intent = "arrivals"

        ordered = sorted(inventory.sections, key=lambda row: (
            offers.get(row.section_id, {}).get("priceCents", float("inf")), -row.available, row.section_id,
        ))

        def get_ticket_options():
            available = [section for section in ordered if section.available > 0
                         and (not target or section.section_id == target.section_id)]
            if budget is not None:
                available = [row for row in available if
                             offers.get(row.section_id, {}).get("priceCents", float("inf")) <= budget]
            chosen = ([target] if target and target.available == 0 and budget is None else available[:5])
            result = []
            for section in chosen:
                offer = offers.get(section.section_id, {})
                result.append({
                    **section.model_dump(), "stadium_section": offer.get("stadiumSection", section.section_id),
                    "row": offer.get("row") if section.capacity == 1 else None,
                    "price_cents": offer.get("priceCents"), "tier": "Tiêu chuẩn",
                })
            return sum(row.available for row in available), result

        result = result_for(local_answer)
        if intent in {"arrivals", "recommendation"}:
            total, sections = get_ticket_options()
            if target and target.available == 0:
                answer = POLICIES["queue"][1]
            elif not total:
                answer = ("Chưa có vé phù hợp với khu và mức giá bạn chọn." if budget is not None else
                          "Hiện các vị trí đã đầy. Bạn có thể đăng ký chờ tại khu muốn chọn.")
            elif total < quantity:
                answer = f"Bạn cần {quantity} vé nhưng hiện chỉ có {total} chỗ phù hợp."
            else:
                answer = f"Hiện còn {total} chỗ" + (" trong tầm giá bạn chọn." if budget is not None else ".")
                if quantity > 1:
                    answer += " Các vị trí dưới đây được giữ từng vé và có thể ở các khu khác nhau."
            result.update(answer=answer, sections=sections)
        elif intent == "guidance":
            result["answer"] = "Bạn cần bao nhiêu vé? Cho mình biết khu hoặc ngân sách mỗi vé bằng USD để lọc."

        if query.mode != "local" and intent == "recommendation":
            action, reason = await self.gemini(prompt, routing=intent)
            provider = "gemini"
            if action is None and self.openrouter_key:
                action, reason = await self.openrouter(prompt)
                provider = "openrouter"
            if action == "ask_preferences":
                result.update(answer="Bạn muốn ưu tiên khu nào, cần bao nhiêu vé và ngân sách bao nhiêu USD mỗi vé?",
                              sections=[])
            if action is not None:
                result["mode"] = provider
            result["fallback"] = reason
        return result

    async def gemini(self, public_prompt: str, *, routing: str) -> tuple[str | None, str | None]:
        if not self.key or not re.fullmatch(r"[a-zA-Z0-9][a-zA-Z0-9._-]{0,80}", self.model):
            return None, "NOT_CONFIGURED"

        now = monotonic()
        while self.requests and self.requests[0] <= now - 60:
            self.requests.popleft()
        if len(self.requests) >= 10 or self.in_flight >= 2:
            return None, "RATE_LIMIT"
        self.requests.append(now)
        self.in_flight += 1
        try:
            async with asyncio.timeout(6):
                reply = await self.client.post(
                    f"https://generativelanguage.googleapis.com/v1beta/models/{self.model}:generateContent",
                    headers={"x-goog-api-key": self.key},
                    json={
                        "systemInstruction": {"parts": [{"text": TOOL_INSTRUCTIONS}]},
                        "contents": [{"parts": [{"text": json.dumps({
                            "question": public_prompt, "topic": routing,
                        }, ensure_ascii=False)}]}],
                        "tools": [{"functionDeclarations": [
                            {"name": name, "description": description}
                            for name, description in TOOL_DESCRIPTIONS.items()
                        ]}],
                        "toolConfig": {"functionCallingConfig": {"mode": "ANY",
                                                                  "allowedFunctionNames": list(TOOL_DESCRIPTIONS)}},
                        "generationConfig": {"maxOutputTokens": 512},
                    },
                )
            if reply.status_code == 429:
                return None, "RATE_LIMIT"
            reply.raise_for_status()
            candidate = reply.json()["candidates"][0]
            if candidate.get("finishReason") != "STOP":
                return None, "PROVIDER_ERROR"
            call = next((part["functionCall"] for part in candidate["content"]["parts"]
                         if "functionCall" in part), {})
            if call.get("name") in TOOL_DESCRIPTIONS and not call.get("args"):
                return call["name"], None
        except (TimeoutError, httpx.TimeoutException):
            return None, "TIMEOUT"
        except (httpx.HTTPError, AttributeError, KeyError, IndexError, TypeError, ValueError):
            pass
        finally:
            self.in_flight -= 1
        return None, "PROVIDER_ERROR"

    async def openrouter(self, public_prompt: str) -> tuple[str | None, str | None]:
        model = self.openrouter_model
        if model != "openrouter/free" and not re.fullmatch(r"[a-zA-Z0-9._-]+/[a-zA-Z0-9._-]+:free", model):
            return None, "NOT_CONFIGURED"

        now = monotonic()
        while self.openrouter_requests and self.openrouter_requests[0] <= now - 60:
            self.openrouter_requests.popleft()
        if now < self.openrouter_retry_at or len(self.openrouter_requests) >= 5 or self.openrouter_in_flight >= 1:
            return None, "RATE_LIMIT"
        self.openrouter_requests.append(now)
        self.openrouter_in_flight += 1
        try:
            async with asyncio.timeout(5):
                reply = await self.client.post(
                    "https://openrouter.ai/api/v1/chat/completions",
                    headers={"Authorization": f"Bearer {self.openrouter_key}"},
                    json={
                        "model": model,
                        "messages": [{"role": "system", "content": TOOL_INSTRUCTIONS},
                                     {"role": "user", "content": public_prompt}],
                        "tools": [
                            {"type": "function", "function": {
                                "name": name, "description": description,
                                "parameters": {"type": "object", "properties": {}, "additionalProperties": False},
                            }} for name, description in TOOL_DESCRIPTIONS.items()
                        ],
                        "tool_choice": "required",
                        "parallel_tool_calls": False,
                        "max_tokens": 256,
                        "provider": {"require_parameters": True,
                                     "max_price": {"prompt": 0, "completion": 0, "request": 0}},
                    },
                )
            if reply.status_code == 429:
                retry = reply.headers.get("Retry-After", "")
                delay = max(1, min(int(retry), 86400)) if re.fullmatch(r"[0-9]{1,8}", retry) else 60
                self.openrouter_retry_at = monotonic() + delay
                return None, "RATE_LIMIT"
            reply.raise_for_status()
            message = reply.json()["choices"][0]["message"]
            calls = message.get("tool_calls", [])
            if len(calls) == 1:
                function = calls[0]["function"]
                if function["name"] in TOOL_DESCRIPTIONS and json.loads(function["arguments"]) == {}:
                    return function["name"], None
        except (TimeoutError, httpx.TimeoutException):
            return None, "TIMEOUT"
        except (httpx.HTTPError, AttributeError, KeyError, IndexError, TypeError, ValueError):
            pass
        finally:
            self.openrouter_in_flight -= 1
        return None, "PROVIDER_ERROR"
