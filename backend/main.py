"""Interview Roulette – live game server (FastAPI + WebSockets).

Game only: a host creates a game in one click (no account needed), players join from their phones
with a code or QR code, and the server runs the game and pushes every screen its own live view.
"""
import asyncio
import json
import os
import secrets
import time

from fastapi import FastAPI, HTTPException, Request, WebSocket, WebSocketDisconnect
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

import engine
from questions import LEVELS

DEMO_MODE = os.environ.get("DEMO_MODE", "1") == "1"
DIST = os.environ.get("FRONTEND_DIST", os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "frontend", "dist"))
MAX_LIVE_ROOMS = 300
TIMERS = (0, 30, 45, 60)  # 0 = the host moves on when everyone is ready

app = FastAPI(title="Interview Roulette", docs_url=None, redoc_url=None, openapi_url=None)


@app.on_event("startup")
async def startup():
    asyncio.get_running_loop().create_task(engine.janitor())


# ---------------------------------------------------------------- security
# Fonts are self-hosted, so nothing is loaded from third parties (no visitor data leaves the site).
CSP = ("default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; font-src 'self'; script-src 'self'; "
       "connect-src 'self' ws: wss:; frame-ancestors 'none'; base-uri 'self'; form-action 'self'")


@app.middleware("http")
async def guard(request: Request, call_next):
    path = request.url.path
    if path.startswith("/api/") and request.method in ("POST", "PUT", "PATCH", "DELETE"):
        # A custom header can't be sent cross-site without CORS (which is off), so other sites can't drive a game.
        if request.headers.get("x-requested-with") != "employables":
            return JSONResponse({"detail": "Request blocked."}, status_code=403)
    resp = await call_next(request)
    resp.headers["Content-Security-Policy"] = CSP
    resp.headers["X-Content-Type-Options"] = "nosniff"
    resp.headers["X-Frame-Options"] = "DENY"
    resp.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    resp.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
    if request.url.scheme == "https" or request.headers.get("x-forwarded-proto") == "https":
        resp.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
    if path.startswith("/api/"):
        resp.headers["Cache-Control"] = "no-store"
    return resp


def client_ip(request: Request):
    # The right-most forwarded address is the one our own proxy saw, so a client can't fake it.
    fwd = request.headers.get("x-forwarded-for")
    return fwd.split(",")[-1].strip() if fwd else (request.client.host if request.client else "?")


_hits: dict[tuple, list] = {}


def rate_limit(request: Request, bucket: str, limit: int, window: int, message: str):
    key = (bucket, client_ip(request))
    now = time.time()
    hits = [t for t in _hits.get(key, []) if now - t < window]
    if len(hits) >= limit:
        raise HTTPException(429, message)
    _hits[key] = hits + [now]


# ---------------------------------------------------------------- public
@app.get("/api/health")
def health():
    return {"ok": True, "live_rooms": len(engine.rooms), "connections": sum(len(r.conns) for r in engine.rooms.values())}


@app.get("/api/practice")
def practice():
    """Ten questions for practising alone. Answers are included because practice runs on the phone."""
    return engine.pick_questions(10, "mixed")


def get_room(code) -> engine.Room:
    r = engine.rooms.get(code.upper().strip())
    if not r:
        raise HTTPException(404, "We couldn't find a game with that code. Please check the code on the main screen.")
    return r


class RoomIn(BaseModel):
    length: int = 10
    difficulty: str = "mixed"
    timer: int = 0


@app.post("/api/rooms")
async def create_room(body: RoomIn, request: Request):
    if body.length not in (10, 20) or body.difficulty not in ("mixed", *LEVELS) or body.timer not in TIMERS:
        raise HTTPException(400, "Please choose the game settings again.")
    rate_limit(request, "create", 30, 3600, "Too many games have been created from this network. Please wait a little while.")
    if len(engine.rooms) >= MAX_LIVE_ROOMS:
        raise HTTPException(503, "The game server is very busy right now. Please try again in a few minutes.")
    code = engine.new_code()
    room = engine.Room(code, body.length, body.difficulty, body.timer)
    engine.rooms[code] = room
    return {"code": code, "host_token": room.host_token}


@app.get("/api/rooms/{code}")
async def room_info(code: str):
    r = get_room(code)
    return {"code": r.code, "phase": r.phase, "player_count": len(r.players)}


class JoinIn(BaseModel):
    nickname: str = Field(max_length=40)


@app.post("/api/rooms/{code}/join")
async def join(code: str, body: JoinIn, request: Request):
    rate_limit(request, "join", 120, 60, "Lots of people are joining from this network. Please wait a moment and try again.")
    r = get_room(code)
    try:
        p = r.add_player(body.nickname)
    except ValueError as e:
        raise HTTPException(400, str(e))
    return {"token": p.token, "nickname": p.nickname}


@app.get("/api/rooms/{code}/my-results")
async def my_results(code: str, request: Request):
    r = get_room(code)
    p = r.by_token.get(request.headers.get("x-player-token", ""))
    if not p:
        raise HTTPException(401, "Please join the game again.")
    if r.phase != "finished":
        raise HTTPException(400, "Your results will be ready when the game ends.")
    return r.player_results(p)


# ---------------------------------------------------------------- host
def host_room(code: str, request: Request) -> engine.Room:
    r = get_room(code)
    if not secrets.compare_digest(request.headers.get("x-host-token", ""), r.host_token):
        raise HTTPException(403, "Only the person hosting this game can do that.")
    return r


@app.get("/api/host/rooms/{code}/state")
async def host_state(code: str, request: Request):
    return host_room(code, request).host_view()


class BotsIn(BaseModel):
    count: int = Field(default=10, ge=1, le=40)


@app.post("/api/host/rooms/{code}/add_bots")
async def add_bots(code: str, body: BotsIn, request: Request):
    if not DEMO_MODE:
        raise HTTPException(404, "Not found")
    r = host_room(code, request)
    return {"added": r.add_bots(body.count)}


@app.post("/api/host/rooms/{code}/{action}")
async def room_action(code: str, action: str, request: Request):
    r = host_room(code, request)
    fn = {"start": r.start, "pause": r.pause, "resume": r.resume, "reveal": r.reveal, "standings": r.standings,
          "next": r.next, "end": r.end, "again": r.play_again}.get(action)
    if not fn:
        raise HTTPException(404, "Unknown action.")
    try:
        fn()
    except ValueError as e:
        raise HTTPException(400, str(e))
    return r.host_view()


@app.get("/api/host/rooms/{code}/results")
async def room_results(code: str, request: Request):
    r = host_room(code, request)
    if r.phase != "finished":
        raise HTTPException(400, "Results are ready when the game ends.")
    rows = []
    for row in r.leaderboard():
        p = next(p for p in r.players.values() if p.nickname == row["nickname"])
        res = r.player_results(p)
        rows.append({"position": row["rank"], "nickname": p.nickname, "sim": p.sim, "points": p.coins, "correct": res["correct"],
                     "questions_played": res["questions_played"], "accuracy": res["accuracy"]})
    return {"round": r.round, "questions_played": r.played, "players": rows}


# ---------------------------------------------------------------- WebSocket: live rooms
@app.websocket("/ws/rooms/{code}")
async def ws_room(ws: WebSocket, code: str):
    origin, host = ws.headers.get("origin", ""), ws.headers.get("host", "")
    if origin and origin.split("://", 1)[-1] != host and not os.environ.get("ALLOW_ANY_ORIGIN"):
        await ws.close(code=4403)
        return
    await ws.accept()
    room = engine.rooms.get(code.upper())
    if not room:
        await ws.send_json({"type": "error", "code": "not_found", "message": "This game has closed or the code is wrong."})
        await ws.close(code=4404)
        return
    # The first message says who is connecting: the host (host_token) or a player (token).
    player = None
    try:
        hello = await asyncio.wait_for(ws.receive_json(), timeout=10)
    except Exception:
        hello = {}
    host_token = str(hello.get("host_token") or "") if isinstance(hello, dict) else ""
    if host_token:
        if not secrets.compare_digest(host_token, room.host_token):
            await ws.send_json({"type": "error", "code": "forbidden", "message": "Only the host can open this screen."})
            await ws.close(code=4403)
            return
        conn = engine.Conn(ws, "host")
    else:
        player = room.by_token.get(str(hello.get("token", ""))) if isinstance(hello, dict) else None
        if not player:
            await ws.send_json({"type": "error", "code": "not_joined", "message": "Please join the game again."})
            await ws.close(code=4401)
            return
        conn = engine.Conn(ws, "player", player.id)
        player.conns += 1
    room.conns.add(conn)
    writer = asyncio.create_task(conn.writer())
    conn.push_state(json.dumps(room.view_for(conn)))
    room.schedule_broadcast()
    try:
        while True:
            raw = await ws.receive_text()
            if len(raw) > 2000 or conn.flood():
                break
            try:
                msg = json.loads(raw)
            except ValueError:
                continue
            t = msg.get("type")
            if t == "ping":
                conn.send({"type": "pong", "t": msg.get("t")})
            elif player and t == "answer":
                try:
                    err = room.answer(player, int(msg.get("q_index")), int(msg.get("choice")))
                except (TypeError, ValueError):
                    err = "That isn't a valid answer."
                if err:
                    conn.send({"type": "error", "message": err})
            elif player and t == "boost":
                err = room.choose_boost(player, str(msg.get("kind")))
                if err:
                    conn.send({"type": "error", "message": err})
    except WebSocketDisconnect:
        pass
    except Exception as e:
        print("ws error", repr(e))
    finally:
        room.conns.discard(conn)
        writer.cancel()
        if player:
            player.conns -= 1
        room.schedule_broadcast()


# ---------------------------------------------------------------- front end
if os.path.isdir(DIST):
    app.mount("/assets", StaticFiles(directory=os.path.join(DIST, "assets")), name="assets")

    @app.api_route("/{path:path}", methods=["GET", "HEAD"], include_in_schema=False)
    def spa(path: str):
        if path.startswith(("api/", "ws/")):
            raise HTTPException(404)
        f = os.path.join(DIST, path)
        if path and os.path.isfile(f) and os.path.realpath(f).startswith(os.path.realpath(DIST)):
            return FileResponse(f)
        return FileResponse(os.path.join(DIST, "index.html"), headers={"Cache-Control": "no-cache"})
