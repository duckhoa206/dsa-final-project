# Tác giả: Phạm Đức Khoa
# Id: 24149170
# Lần truy cập cuối: 28/12/2026
# Nội dung: Kiểm thử an toàn và chế độ dự phòng của trợ lý vé

import json
import os
import sqlite3
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

import httpx
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src/backend"))

from advisor import Advisor, AdvisorQuestion, Inventory, Section
from api import app


class AdvisorTest(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.inventory = Inventory(sections=[
            Section(section_id="B", available=0, capacity=1),
            Section(section_id="A", available=2, capacity=2),
        ])
        self.config = patch.dict(os.environ, {
            "GEMINI_API_KEY": "test-key", "GEMINI_MODEL": "test-model",
            "OPENROUTER_API_KEY": "", "OPENROUTER_MODEL": "openrouter/free",
        })
        self.config.start()
        self.addCleanup(self.config.stop)

    async def ask(self, handler, *, question="Bạn gợi ý gì để chọn khu?"):
        async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
            return await Advisor(client).answer(
                AdvisorQuestion(question=question), self.inventory, {"303": "b"},
                {"A": {"stadiumSection": "302", "row": "21", "priceCents": 9790}, "B": {"stadiumSection": "303", "row": "17"}},
            )

    async def test_local_reads_current_availability_without_provider(self):
        def unexpected(_request):
            self.fail("Chế độ cục bộ gọi Gemini")

        result = await self.ask(unexpected, question="Khu nào còn chỗ?")
        self.assertEqual([section["section_id"] for section in result["sections"]], ["A"])
        self.assertEqual(result["sections"][0]["stadium_section"], "302")
        # Khu A có 2 vé nên không gắn với một hàng cụ thể; ghế đơn B vẫn có.
        self.assertIsNone(result["sections"][0]["row"])
        self.assertIn("2 chỗ", result["answer"])
        full = await self.ask(unexpected, question="Khu 303 còn chỗ không?")
        self.assertEqual((full["sections"][0]["available"], full["sections"][0]["row"]), (0, "17"))
        self.assertIn("Đăng ký chờ", full["answer"])

    async def test_synonyms_budget_and_static_reference(self):
        def no_provider(_request):
            self.fail("Câu cơ bản phải chạy cục bộ")
        free = await self.ask(no_provider, question="Ghế nào trống, giá vé dưới 100 USD?")
        self.assertEqual(free["sections"][0]["price_cents"], 9790)
        expensive = await self.ask(no_provider, question="Cần 2 vé dưới 50 USD")
        self.assertEqual(expensive["sections"], [])
        self.assertIn("mức giá", expensive["answer"])
        policy = await self.ask(no_provider, question="Có được mang hành lý không?")
        self.assertEqual(policy["reference"]["title"], "Nội quy MetLife")
        self.assertEqual(policy["sections"], [])

    async def test_out_of_scope_does_not_use_gemini(self):
        def unexpected(_request):
            self.fail("Câu ngoài phạm vi đã gọi Gemini")

        for question in ("bạn coding được ko", "gợi ý học Python", "viết code web đặt vé", "tư vấn cho mình"):
            with self.subTest(question=question):
                result = await self.ask(unexpected, question=question)
                self.assertIn("trợ lý của web đặt vé", result["answer"])
                self.assertEqual(result["sections"], [])
                self.assertIsNone(result["fallback"])

    async def test_waitlist_shortcut_stays_on_topic_without_gemini(self):
        def unexpected(_request):
            self.fail("Hỏi về hàng chờ không cần gọi Gemini")

        result = await self.ask(unexpected, question="Khu đầy thì làm gì?")
        self.assertIn("Đăng ký chờ", result["answer"])

    async def test_gemini_payload_excludes_user_input_and_preserves_local_results(self):
        def respond(request):
            self.assertEqual(request.url.host, "generativelanguage.googleapis.com")
            self.assertEqual(request.headers["x-goog-api-key"], "test-key")
            self.assertNotIn("test-key", str(request.url))
            payload = json.loads(request.content)
            self.assertEqual(set(payload), {"systemInstruction", "contents", "generationConfig", "tools", "toolConfig"})
            prompt = json.loads(payload["contents"][0]["parts"][0]["text"])
            self.assertEqual(set(prompt), {"question", "topic"})
            self.assertEqual(prompt["question"], "Tôi nên chọn khu nào?")
            self.assertEqual([tool["name"] for tool in payload["tools"][0]["functionDeclarations"]],
                             ["get_ticket_options", "ask_preferences"])
            self.assertNotIn(b"customer-A1", request.content)
            self.assertNotIn(b"123456", request.content)
            return httpx.Response(200, json={"candidates": [
                {"finishReason": "STOP", "content": {"parts": [{"functionCall": {"name": "get_ticket_options", "args": {}}}]}},
            ]})

        result = await self.ask(respond, question="Bạn gợi ý khu nào cho khách customer-A1, tham chiếu 123456?")
        self.assertEqual(result["mode"], "gemini")
        self.assertIsNone(result["gemini_note"])
        self.assertEqual(result["sections"][0]["available"], 2)

    async def test_provider_timeout_falls_back(self):
        def timeout(request):
            raise httpx.ReadTimeout("provider timeout", request=request)

        result = await self.ask(timeout)
        self.assertEqual((result["mode"], result["fallback"]), ("local", "TIMEOUT"))

    async def test_provider_quota_and_malformed_response_fall_back(self):
        for status, reason in [(429, "RATE_LIMIT"), (200, "PROVIDER_ERROR")]:
            with self.subTest(status=status):
                result = await self.ask(lambda _: httpx.Response(status, json={}))
                self.assertEqual((result["mode"], result["fallback"]), ("local", reason))

    async def test_openrouter_fallback_uses_free_routing_and_validated_database(self):
        hosts = []

        def respond(request):
            hosts.append(request.url.host)
            if request.url.host == "generativelanguage.googleapis.com":
                return httpx.Response(429)
            self.assertEqual(request.url.host, "openrouter.ai")
            self.assertEqual(request.url.path, "/api/v1/chat/completions")
            self.assertEqual(request.headers["Authorization"], "Bearer test-router-key")
            payload = json.loads(request.content)
            self.assertEqual(payload["model"], "openrouter/free")
            self.assertEqual(payload["provider"]["max_price"], {"prompt": 0, "completion": 0, "request": 0})
            self.assertNotIn(b"private-ref-987", request.content)
            return httpx.Response(200, json={"choices": [{"message": {
                "content": "Có 99 vé",
                "tool_calls": [{"function": {"name": "get_ticket_options", "arguments": "{}"}}],
            }}]})

        with patch.dict(os.environ, {"OPENROUTER_API_KEY": "test-router-key"}):
            result = await self.ask(respond, question="Bạn gợi ý khu nào cho private-ref-987?")
        self.assertEqual(hosts, ["generativelanguage.googleapis.com", "openrouter.ai"])
        self.assertEqual(result["mode"], "openrouter")
        self.assertEqual(result["sections"][0]["available"], 2)
        self.assertNotIn("99", result["answer"])

    async def test_openrouter_skips_unrelated_and_never_uses_paid_model(self):
        hosts = []

        def respond(request):
            hosts.append(request.url.host)
            return httpx.Response(503)

        with patch.dict(os.environ, {"OPENROUTER_API_KEY": "test-router-key",
                                     "OPENROUTER_MODEL": "some-provider/paid-model"}):
            result = await self.ask(respond, question="Bạn coding được ko?")
            self.assertEqual(result["mode"], "local")
            self.assertEqual(hosts, [])
            result = await self.ask(respond)
        self.assertEqual(hosts, ["generativelanguage.googleapis.com"])
        self.assertEqual(result["mode"], "local")

    async def test_openrouter_honors_retry_after_and_returns_local(self):
        hosts = []

        def respond(request):
            hosts.append(request.url.host)
            return httpx.Response(429, headers={"Retry-After": "60"})

        with patch.dict(os.environ, {"GEMINI_API_KEY": "", "OPENROUTER_API_KEY": "test-router-key"}):
            async with httpx.AsyncClient(transport=httpx.MockTransport(respond)) as client:
                advisor = Advisor(client)
                for _ in range(2):
                    result = await advisor.answer(AdvisorQuestion(question="Bạn gợi ý khu nào?"),
                                                  self.inventory, {}, {})
                    self.assertEqual((result["mode"], result["fallback"]), ("local", "RATE_LIMIT"))
        self.assertEqual(hosts, ["openrouter.ai"])

    async def test_budget_limits_upstream_calls(self):
        calls = 0

        def rate_limited(_request):
            nonlocal calls
            calls += 1
            return httpx.Response(429)

        async with httpx.AsyncClient(transport=httpx.MockTransport(rate_limited)) as client:
            advisor = Advisor(client)
            for _ in range(11):
                result = await advisor.answer(AdvisorQuestion(question="Bạn gợi ý khu nào?"),
                                              self.inventory, {}, {})
                self.assertEqual(result["fallback"], "RATE_LIMIT")
            self.assertEqual(calls, 10)


class AdvisorHTTPTest(unittest.TestCase):
    def test_rejects_invalid_input_without_reflecting_content(self):
        with TemporaryDirectory() as temp, patch.dict(os.environ, {
            "WORLDCUP_DB": str(Path(temp) / "catalog.sqlite"),
        }), TestClient(app) as client:
            for question, status in [(" ", 400), ("private" * 50, 400), ("private" * 650, 413)]:
                result = client.post("/api/advisor", json={"question": question})
                self.assertEqual(result.status_code, status)
                self.assertNotIn("private", result.text)
            result = client.post("/api/advisor", data={"question": "còn vé?"})
            self.assertEqual(result.status_code, 415)

    def test_legacy_request_gets_database_grounded_answer(self):
        with TemporaryDirectory() as temp, patch.dict(os.environ, {
            "WORLDCUP_DB": str(Path(temp) / "catalog.sqlite"),
        }), TestClient(app) as client:
            def inventory(_request):
                return httpx.Response(200, json={"ok": True, "value": {
                    "sections": [{"section_id": "A", "available": 1, "capacity": 1}],
                }})

            core = httpx.AsyncClient(transport=httpx.MockTransport(inventory), base_url="http://core")
            with patch.object(app.state, "ticket_core", core):
                result = client.post("/api/advisor", json={"question": "Khu nào còn chỗ?", "mode": "local"})
                client.portal.call(core.aclose)
            self.assertEqual(result.status_code, 200)
            self.assertEqual(result.json()["value"]["sections"][0]["stadium_section"], "302")
            self.assertEqual(result.json()["value"]["sections"][0]["row"], "21")

    def test_advisor_reloads_price_and_reports_catalog_failure(self):
        from contextlib import closing
        from catalog import connect

        with TemporaryDirectory() as temp, patch.dict(os.environ, {
            "WORLDCUP_DB": str(Path(temp) / "catalog.sqlite"),
        }), TestClient(app) as client:
            def inventory(_request):
                return httpx.Response(200, json={"ok": True, "value": {
                    "sections": [{"section_id": "A", "available": 1, "capacity": 1}],
                }})

            core = httpx.AsyncClient(transport=httpx.MockTransport(inventory), base_url="http://core")
            with patch.object(app.state, "ticket_core", core):
                payload = {"question": "Khu 302 còn ghế nào trống?"}
                with closing(connect(Path(temp) / "catalog.sqlite")) as db, db:
                    db.execute("UPDATE ticket_offers SET price_cents = 10250 WHERE section_id = 'A'")
                result = client.post("/api/advisor", json=payload).json()
                self.assertEqual(result["value"]["sections"][0]["price_cents"], 10250)
                with patch("api.read_offers", side_effect=sqlite3.OperationalError):
                    response = client.post("/api/advisor", json=payload)
                    self.assertEqual(response.json()["code"], "CATALOG_UNAVAILABLE")
                client.portal.call(core.aclose)

    def test_support_minimal_and_rate_limited(self):
        from uuid import uuid4
        from contextlib import closing
        from catalog import connect

        with TemporaryDirectory() as temp, patch.dict(os.environ, {
            "WORLDCUP_DB": str(Path(temp) / "catalog.sqlite"),
        }), TestClient(app) as client:
            headers = {"x-ticket-session": str(uuid4())}
            transaction = str(uuid4())
            body = {"topic": "payment", "transaction_id": transaction}
            first = client.post("/api/support/tickets", json=body, headers=headers)
            self.assertEqual(first.status_code, 201)
            again = client.post("/api/support/tickets", json=body, headers=headers)
            self.assertEqual(first.json(), again.json())
            with closing(connect(Path(temp) / "catalog.sqlite")) as db:
                row = dict(db.execute("SELECT * FROM support_tickets").fetchone())
                self.assertEqual(row["transaction_id"], transaction)
                self.assertNotIn("message", row)
            for _ in range(2):
                client.post("/api/support/tickets", json=body, headers=headers)
            self.assertEqual(client.post("/api/support/tickets", json=body, headers=headers).status_code, 429)

    def test_off_topic_returns_scope_reply_even_when_core_is_unavailable(self):
        with TemporaryDirectory() as temp, patch.dict(os.environ, {
            "WORLDCUP_DB": str(Path(temp) / "catalog.sqlite"),
        }), TestClient(app) as client, patch.object(app.state, "ticket_core", None):
            response = client.post("/api/advisor", json={"question": "bạn coding được ko"})
            self.assertEqual(response.status_code, 200)
            self.assertIn("trợ lý của web đặt vé", response.json()["value"]["answer"])

    def test_reports_core_error_without_fake_inventory(self):
        with TemporaryDirectory() as temp, patch.dict(os.environ, {
            "WORLDCUP_DB": str(Path(temp) / "catalog.sqlite"),
        }), TestClient(app) as client:
            def offline(request):
                raise httpx.ConnectError("offline", request=request)

            core = httpx.AsyncClient(transport=httpx.MockTransport(offline), base_url="http://core")
            with patch.object(app.state, "ticket_core", core):
                result = client.post("/api/advisor", json={"question": "Còn vé?"})
                client.portal.call(core.aclose)
            self.assertEqual(result.status_code, 503)
            self.assertEqual(result.json()["code"], "BACKEND_UNAVAILABLE")
