# Tác giả: Phạm Đức Khoa
# Id: 24149170
# Lần truy cập cuối: 16/12/2026
# Nội dung: API danh mục World Cup 2026 và giữ vé

import os
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from pathlib import Path

import httpx
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse, Response
from fastapi.staticfiles import StaticFiles

from catalog import DATA, DEFAULT_DB, load_catalog, load_pitch_photo
from fifa_statistics import catalog_links, load_asset, load_datasets, load_overview, scoring_preview


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    app.state.db_path = Path(os.environ.get("WORLDCUP_DB", DEFAULT_DB))
    app.state.catalog = load_catalog(app.state.db_path)
    overview = load_overview(app.state.db_path)
    if overview is not None:
        app.state.catalog["statistics"] = overview
    app.state.fifa_statistics = load_datasets(app.state.db_path)
    app.state.team_flags = catalog_links(app.state.fifa_statistics, app.state.catalog["players"])
    async with httpx.AsyncClient(
        base_url=os.environ.get("CROW_BASE_URL", "http://127.0.0.1:8080"),
        timeout=5.0,
        trust_env=False,
    ) as client:
        app.state.ticket_core = client
        yield


app = FastAPI(title="API đặt vé", lifespan=lifespan)
app.mount("/api/catalog/photos", StaticFiles(directory=DATA / "photos"), name="player-photos")


def api_error(status: int, code: str) -> JSONResponse:
    return JSONResponse(
        {"ok": False, "code": code, "value": None},
        status_code=status,
        headers={"Cache-Control": "no-store"},
    )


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


@app.get("/api/statistics/{kind}")
def statistics_dataset(request: Request, kind: str, preview: bool = False):
    if kind not in {"team", "player"}:
        return api_error(404, "FIFA_DATASET_NOT_FOUND")
    dataset = request.app.state.fifa_statistics.get(kind)
    if dataset is None:
        return api_error(503, "FIFA_DATASET_UNAVAILABLE")
    return scoring_preview(dataset, kind) if preview else dataset


async def call_core(request: Request, path: str) -> Response:
    client: httpx.AsyncClient = request.app.state.ticket_core
    body = await request.body() if request.method == "POST" else None
    try:
        reply = await client.request(request.method, path, content=body)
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


@app.post("/api/holds", status_code=201)
async def create_hold(request: Request) -> Response:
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
    return await call_core(request, "/api/waitlist")


@app.post("/api/holds/{hold_id}/confirm")
async def confirm_hold(hold_id: str, request: Request) -> Response:
    return await call_hold(request, hold_id, "/confirm")


@app.post("/api/holds/{hold_id}/cancel")
async def cancel_hold(hold_id: str, request: Request) -> Response:
    return await call_hold(request, hold_id, "/cancel")


@app.get("/api/next-expiring")
async def next_expiring(request: Request) -> Response:
    return await call_core(request, "/api/next-expiring")


@app.post("/api/clock/advance")
async def advance_clock(request: Request) -> Response:
    return await call_core(request, "/api/clock/advance")
