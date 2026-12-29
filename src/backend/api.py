# Tác giả: Phạm Đức Khoa
# Id: 24149170
# Lần truy cập cuối: 29/12/2026
# Nội dung: API danh mục World Cup 2026 và giữ vé

import os
import re
import sqlite3
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Literal
from uuid import UUID

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, Request
from fastapi.encoders import jsonable_encoder
from fastapi.responses import JSONResponse, Response
from pydantic import BaseModel, ConfigDict, ValidationError
from starlette.concurrency import run_in_threadpool
from fastapi.staticfiles import StaticFiles
from starlette.exceptions import HTTPException

from advisor import (
    SCOPE_REPLY, Advisor, AdvisorQuestion, Inventory, booking_guide, is_ticket_question, result_for, support_topic,
)
from advisor_data import RequestLimits, create_support_ticket, normalize, read_offers, retrieve_reference
from catalog import DATA, DEFAULT_DB, load_catalog, load_pitch_photo
from fifa_statistics import catalog_links, load_asset, load_datasets, load_overview, scoring_preview
from player_analysis import build_player_analysis


# Mọi body gửi lên đều là vài trường ngắn.
MAX_BODY = 4096


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    backend = Path(__file__).parent
    config = backend / ".env"
    if not config.is_file():
        config = backend / ".local/gemini.env"
    load_dotenv(config, interpolate=False)
    app.state.limits = RequestLimits()
    app.state.db_path = Path(os.environ.get("WORLDCUP_DB", DEFAULT_DB))
    app.state.catalog = load_catalog(app.state.db_path)
    overview = load_overview(app.state.db_path)
    if overview is not None:
        app.state.catalog["statistics"] = overview
    app.state.fifa_statistics = load_datasets(app.state.db_path)
    app.state.team_flags = catalog_links(app.state.fifa_statistics, app.state.catalog["players"])
    dataset = app.state.fifa_statistics.get("player")
    app.state.player_summary, app.state.player_details = (
        build_player_analysis(dataset) if dataset is not None else (None, {})
    )
    async with httpx.AsyncClient(
        base_url=os.environ.get("CROW_BASE_URL", "http://127.0.0.1:8080"),
        timeout=5.0,
        trust_env=False,
    ) as client, httpx.AsyncClient(timeout=5.0, trust_env=False) as gemini:
        app.state.ticket_core = client
        app.state.advisor = Advisor(gemini)
        yield


app = FastAPI(title="API đặt vé", lifespan=lifespan)
app.mount("/api/catalog/photos", StaticFiles(directory=DATA / "photos"), name="player-photos")


def api_error(status: int, code: str) -> JSONResponse:
    return JSONResponse(
        {"ok": False, "code": code, "value": None},
        status_code=status,
        headers={"Cache-Control": "no-store"},
    )


@app.exception_handler(HTTPException)
async def http_error(_request: Request, error: HTTPException) -> JSONResponse:
    code = {404: "NOT_FOUND", 405: "METHOD_NOT_ALLOWED"}.get(error.status_code, "INVALID_INPUT")
    response = api_error(error.status_code, code)
    response.headers.update(error.headers or {})
    return response


@app.get("/api/catalog/matches")
def catalog_matches(request: Request):
    return request.app.state.catalog["matches"]


@app.get("/api/catalog/statistics")
def catalog_statistics(request: Request):
    return request.app.state.catalog["statistics"]


@app.get("/api/catalog/stadiums/{id}")
def catalog_stadium(request: Request, id: str):
    stadium = request.app.state.catalog["stadiums"].get(id)
    return stadium if stadium else api_error(404, "STADIUM_NOT_FOUND")


@app.get("/api/catalog/stadiums/{id}/pitch-photo")
def catalog_pitch_photo(request: Request, id: str):
    photo = load_pitch_photo(request.app.state.db_path, id)
    if photo is None:
        return api_error(404, "PITCH_PHOTO_NOT_FOUND")
    return Response(photo, media_type="image/webp", headers={"Cache-Control": "no-cache"})


@app.get("/api/catalog/players")
def catalog_players(request: Request, team: str | None = None):
    players = request.app.state.catalog["players"]
    if team:
        return [player for player in players if player["team_id"] == team.upper()]
    return players


@app.get("/api/statistics/flags")
def statistics_flags(request: Request):
    return request.app.state.team_flags


@app.get("/api/statistics/assets/{digest}")
def statistics_asset(request: Request, digest: str):
    asset = load_asset(request.app.state.db_path, digest)
    if asset is None:
        return api_error(404, "FIFA_ASSET_NOT_FOUND")
    content_type, body = asset
    return Response(body, media_type=content_type, headers={"Cache-Control": "public, max-age=31536000, immutable"})


@app.get("/api/statistics/players/summary")
def player_summary(request: Request):
    summary = request.app.state.player_summary
    if summary is None:
        return api_error(503, "FIFA_DATASET_UNAVAILABLE")
    return summary


@app.get("/api/statistics/players/{player_id}")
def player_detail(request: Request, player_id: str):
    if request.app.state.player_summary is None:
        return api_error(503, "FIFA_DATASET_UNAVAILABLE")
    player = request.app.state.player_details.get(player_id)
    if player is None:
        return api_error(404, "PLAYER_NOT_FOUND")
    return player


@app.get("/api/statistics/{kind}")
def statistics_dataset(request: Request, kind: str, preview: bool = False):
    if kind not in {"team", "player"}:
        return api_error(404, "FIFA_DATASET_NOT_FOUND")
    dataset = request.app.state.fifa_statistics.get(kind)
    if dataset is None:
        return api_error(503, "FIFA_DATASET_UNAVAILABLE")
    return scoring_preview(dataset, kind) if preview else dataset


async def read_limited(request: Request) -> bytes | None:
    body = bytearray()
    async for chunk in request.stream():
        if len(body) + len(chunk) > MAX_BODY:
            return None
        body.extend(chunk)
    return bytes(body)


async def call_core(request: Request, path: str) -> Response:
    client: httpx.AsyncClient = request.app.state.ticket_core
    body = None
    if request.method == "POST":
        body = await read_limited(request)
        if body is None:
            return api_error(413, "INVALID_INPUT")
    # Chỉ chuyển tiếp mã bí mật đúng định dạng, giá trị khác coi như không gửi.
    token = request.headers.get("x-hold-token", "")
    headers = {"X-Hold-Token": token} if re.fullmatch(r"[0-9a-f]{32}", token) else None
    try:
        reply = await client.request(request.method, path, content=body, headers=headers)
    except httpx.RequestError:
        return api_error(503, "BACKEND_UNAVAILABLE")

    if reply.headers.get("content-type", "").split(";", 1)[0] != "application/json":
        return api_error(502, "BACKEND_INVALID_RESPONSE")
    return Response(
        reply.content,
        status_code=reply.status_code,
        media_type="application/json",
        headers={"Cache-Control": "no-store"},
    )


@app.get("/api/sections")
async def list_sections(request: Request) -> Response:
    return await call_core(request, "/api/sections")


class SupportRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    topic: Literal["payment", "seat_conflict", "refund", "group"]
    transaction_id: UUID | None = None


def session_id(request: Request) -> str | None:
    try:
        return str(UUID(request.headers.get("x-ticket-session", "")))
    except ValueError:
        return None


def limit(request: Request, scope: str, maximum: int, seconds: int):
    ip = request.client.host if request.client else "local"
    return request.app.state.limits.allow(scope, ip, session_id(request), maximum, seconds)


def success(value: dict, status: int = 200) -> JSONResponse:
    return JSONResponse({"ok": True, "code": "OK", "value": jsonable_encoder(value)},
                        status_code=status, headers={"Cache-Control": "no-store"})


async def bounded_json(request: Request, model):
    if request.headers.get("content-type", "").split(";", 1)[0].strip().lower() != "application/json":
        return api_error(415, "INVALID_INPUT")
    body = await read_limited(request)
    if body is None:
        return api_error(413, "INVALID_INPUT")
    try:
        return model.model_validate_json(body)
    except ValidationError:
        return api_error(400, "INVALID_INPUT")


@app.post("/api/support/tickets", status_code=201)
async def support_ticket(request: Request) -> Response:
    if not limit(request, "support", 4, 300):
        return api_error(429, "RATE_LIMIT")
    identity = session_id(request)
    if identity is None:
        return api_error(400, "INVALID_INPUT")
    query = await bounded_json(request, SupportRequest)
    if isinstance(query, Response):
        return query
    try:
        ticket = await run_in_threadpool(create_support_ticket, request.app.state.db_path, identity,
                                         query.topic, str(query.transaction_id) if query.transaction_id else None)
    except sqlite3.Error:
        return api_error(503, "SUPPORT_UNAVAILABLE")
    return success(ticket, 201)


@app.post("/api/advisor")
async def advise(request: Request) -> Response:
    if not limit(request, "advisor", 24, 60):
        return api_error(429, "RATE_LIMIT")
    query = await bounded_json(request, AdvisorQuestion)
    if isinstance(query, Response):
        return query

    matches = request.app.state.catalog["matches"]
    plain = normalize(query.question)
    if topic := support_topic(plain):
        return success(result_for("Yêu cầu này cần bộ phận hỗ trợ. Bạn có thể tạo phiếu để lưu mã tiếp nhận.",
                                  support_topic=topic))
    if guide := booking_guide(plain):
        return success(guide)
    if reference := retrieve_reference(plain, matches):
        return success(result_for(reference["answer"], reference=reference))
    if plain in {"hi", "hello", "chao", "xin chao", "chao ban", "alo"}:
        return success(result_for("Chào bạn! Mình có thể tìm vé còn chỗ hoặc hướng dẫn giữ vé."))
    if not is_ticket_question(plain):
        return success(result_for(SCOPE_REPLY))

    # Read the same source as GET /api/sections without forwarding the advisor body.
    try:
        reply = await request.app.state.ticket_core.get("/api/sections")
        reply.raise_for_status()
        data = reply.json()
        if data["ok"] is not True:
            return api_error(502, "BACKEND_INVALID_RESPONSE")
        inventory = Inventory.model_validate(data["value"])
    except httpx.RequestError:
        return api_error(503, "BACKEND_UNAVAILABLE")
    except (httpx.HTTPStatusError, ValueError, KeyError, TypeError):
        return api_error(502, "BACKEND_INVALID_RESPONSE")

    try:
        offers = await run_in_threadpool(read_offers, request.app.state.db_path)
    except sqlite3.Error:
        return api_error(503, "CATALOG_UNAVAILABLE")
    section_ids = {row["stadiumSection"].casefold(): key.casefold() for key, row in offers.items()}
    result = await request.app.state.advisor.answer(query, inventory, section_ids, offers, matches)
    return success(result)


@app.post("/api/holds", status_code=201)
async def create_hold(request: Request) -> Response:
    if not limit(request, "reservation", 12, 60):
        return api_error(429, "RATE_LIMIT")
    return await call_core(request, "/api/holds")


@app.get("/api/holds/{hold_id}")
async def get_hold(hold_id: str, request: Request) -> Response:
    return await call_hold(request, hold_id)


async def call_hold(request: Request, hold_id: str, action: str = "") -> Response:
    if not (hold_id.isascii() and hold_id.isdecimal() and hold_id.strip("0")):
        return api_error(400, "INVALID_INPUT")
    return await call_core(request, f"/api/holds/{hold_id}{action}")


@app.post("/api/waitlist", status_code=201)
async def join_waitlist(request: Request) -> Response:
    if not limit(request, "reservation", 12, 60):
        return api_error(429, "RATE_LIMIT")
    return await call_core(request, "/api/waitlist")


@app.post("/api/holds/{hold_id}/confirm")
async def confirm_hold(hold_id: str, request: Request) -> Response:
    return await call_hold(request, hold_id, "/confirm")


@app.post("/api/holds/{hold_id}/cancel")
async def cancel_hold(hold_id: str, request: Request) -> Response:
    return await call_hold(request, hold_id, "/cancel")


@app.get("/api/overview")
async def overview(request: Request) -> Response:
    return await call_core(request, "/api/overview")


@app.get("/api/next-expiring")
async def next_expiring(request: Request) -> Response:
    return await call_core(request, "/api/next-expiring")


@app.post("/api/clock/advance")
async def advance_clock(request: Request) -> Response:
    return await call_core(request, "/api/clock/advance")
