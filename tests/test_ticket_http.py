# Tác giả: Phạm Đức Khoa
# Id: 24149170
# Lần truy cập cuối: 28/12/2026
# Nội dung: Kiểm thử lớp FastAPI chuyển tiếp yêu cầu giữ vé

import os
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import httpx
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src/backend"))
from api import app


class TicketForwardingTest(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        environment = patch.dict(os.environ, {"WORLDCUP_DB": str(Path(folder.name) / "catalog.sqlite")})
        environment.start()
        self.addCleanup(environment.stop)
        self.client = TestClient(app)
        self.client.__enter__()
        self.addCleanup(self.client.__exit__, None, None, None)

        self.received = []

        def core(request):
            self.received.append(request)
            return httpx.Response(200, json={"ok": True, "code": "OK", "value": {}})

        fake = httpx.AsyncClient(transport=httpx.MockTransport(core), base_url="http://core")
        replaced = patch.object(app.state, "ticket_core", fake)
        replaced.start()
        self.addCleanup(replaced.stop)

    def test_forwards_a_small_body_unchanged(self):
        body = b'{"section_id":"A","customer_id":"an"}'
        self.assertEqual(self.client.post("/api/holds", content=body).status_code, 200)
        self.assertEqual(self.received[0].content, body)

    def test_forwards_the_overview_request(self):
        self.assertEqual(self.client.get("/api/overview").status_code, 200)
        self.assertEqual(self.received[0].url.path, "/api/overview")

    def test_rejects_large_bodies_before_reaching_core(self):
        for path in ("/api/holds", "/api/waitlist", "/api/holds/1/cancel", "/api/clock/advance"):
            response = self.client.post(path, content=b"x" * 4097)
            self.assertEqual((response.status_code, response.json()["code"]), (413, "INVALID_INPUT"), path)
        self.assertEqual(self.received, [])

    def test_forwards_only_well_formed_hold_tokens(self):
        token = "0123456789abcdef" * 2
        self.client.post("/api/holds/1/confirm", headers={"X-Hold-Token": token})
        self.client.post("/api/holds/1/cancel", headers={"X-Hold-Token": "không phải mã".encode()})
        self.assertEqual(self.received[0].headers["x-hold-token"], token)
        self.assertNotIn("x-hold-token", self.received[1].headers)

    def test_unknown_routes_use_the_shared_error_shape(self):
        missing = self.client.get("/api/nope")
        self.assertEqual(missing.status_code, 404)
        self.assertEqual(missing.json(), {"ok": False, "code": "NOT_FOUND", "value": None})
        wrong_method = self.client.delete("/api/holds/1")
        self.assertEqual(wrong_method.status_code, 405)
        self.assertEqual(wrong_method.json()["code"], "METHOD_NOT_ALLOWED")


if __name__ == "__main__":
    unittest.main()
