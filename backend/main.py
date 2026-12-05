"""The Employables – demo API server (FastAPI + WebSockets)."""
import asyncio
import csv
import datetime as dt
import io
import json
import os
import random
import re
import time
import uuid

from fastapi import Depends, FastAPI, HTTPException, Request, Response, WebSocket, WebSocketDisconnect
from fastapi.responses import FileResponse, JSONResponse, PlainTextResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

import db
import engine
import reports
import security
import seed

DEMO_MODE = os.environ.get("DEMO_MODE", "1") == "1"
DIST = os.environ.get("FRONTEND_DIST", os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "frontend", "dist"))
DIFFS = ("foundation", "intermediate", "advanced")
DIFF_ALIASES = {"f": "foundation", "foundation": "foundation", "i": "intermediate", "intermediate": "intermediate",
                "a": "advanced", "advanced": "advanced"}

app = FastAPI(title="The Employables – demo API", docs_url=None, redoc_url=None, openapi_url=None)


@app.on_event("startup")
async def startup():
    db.init()
    seed.seed()
    asyncio.get_running_loop().create_task(engine.janitor())


# ---------------------------------------------------------------- security middleware
CSP = ("default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
       "font-src 'self' https://fonts.gstatic.com; script-src 'self'; connect-src 'self' ws: wss:; frame-ancestors 'none'; "
       "base-uri 'self'; form-action 'self'")
_join_hits: dict[str, list] = {}


@app.middleware("http")
async def guard(request: Request, call_next):
    path = request.url.path
    if path.startswith("/api/") and request.method in ("POST", "PUT", "PATCH", "DELETE"):
        # Custom header can't be sent cross-site without CORS (which is off): blocks CSRF alongside SameSite cookies.
        if request.headers.get("x-requested-with") != "employables":
            return JSONResponse({"detail": "Request blocked."}, status_code=403)
    resp = await call_next(request)
    resp.headers["Content-Security-Policy"] = CSP
    resp.headers["X-Content-Type-Options"] = "nosniff"
    resp.headers["X-Frame-Options"] = "DENY"
    resp.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    resp.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
    if _is_https(request):
        resp.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
    if path.startswith("/api/"):
        resp.headers["Cache-Control"] = "no-store"
    return resp


def _is_https(request):
    return request.url.scheme == "https" or request.headers.get("x-forwarded-proto") == "https"


def client_ip(request: Request):
    return (request.headers.get("x-forwarded-for") or (request.client.host if request.client else "?")).split(",")[0].strip()


# ---------------------------------------------------------------- auth helpers
def current_user(request: Request):
    u, reason = security.user_for_token(request.cookies.get(security.COOKIE))
    if not u:
        raise HTTPException(401, reason or "Please sign in.")
    return u


def require_admin(u=Depends(current_user)):
    if u["role"] != "admin":
        raise HTTPException(403, "Administrators only.")
    return u


def branch_row(branch_id):
    if not branch_id:
        return None
    return db.one("SELECT b.*, o.name AS org_name FROM branches b JOIN orgs o ON o.id=b.org_id WHERE b.id=?", branch_id)


def user_payload(u):
    br = branch_row(u["branch_id"])
    return {"id": u["id"], "email": u["email"], "name": u["name"], "role": u["role"],
            "branch": {"id": br["id"], "name": br["name"], "org_name": br["org_name"]} if br else None,
            "licence": security.licence_state(br)}


class LoginIn(BaseModel):
    email: str = Field(max_length=200)
    password: str = Field(max_length=200)


@app.post("/api/auth/login")
def login(body: LoginIn, request: Request, response: Response):
    email = body.email.strip().lower()
    wait = security.check_lock(email)
    if wait:
        raise HTTPException(429, f"Too many attempts. Try again in {wait // 60 + 1} minute(s).")
    u = db.one("SELECT * FROM users WHERE email=?", email)
    if not u or not security.verify_password(body.password, u["password_hash"]):
        security.record_fail(email)
        raise HTTPException(401, "Email or password is incorrect.")
    if not u["active"]:
        raise HTTPException(403, "This account has been deactivated. Please contact your administrator.")
    security.clear_fails(email)
    device = request.headers.get("user-agent", "unknown")
    token, replaced = security.create_session(u["id"], device)
    response.set_cookie(security.COOKIE, token, httponly=True, secure=_is_https(request), samesite="lax",
                        max_age=security.SESSION_HOURS * 3600, path="/")
    db.audit(u, "auth.login", f"Signed in{' – previous device signed out' if replaced else ''}")
    return {"user": user_payload(u), "signed_out_other_device": bool(replaced)}


@app.post("/api/auth/logout")
def logout(request: Request, response: Response):
    security.end_session(request.cookies.get(security.COOKIE))
    response.delete_cookie(security.COOKIE, path="/")
    return {"ok": True}


@app.get("/api/auth/me")
def me(u=Depends(current_user)):
    return user_payload(u)


# ---------------------------------------------------------------- public
def games_list():
    games = db.q("SELECT * FROM games ORDER BY number")
    counts = db.q("SELECT game_id, difficulty, COUNT(*) n FROM questions WHERE active=1 GROUP BY game_id, difficulty")
    by = {}
    for c in counts:
        by.setdefault(c["game_id"], {})[c["difficulty"]] = c["n"]
    out = []
    for g in games:
        cnt = by.get(g["id"], {})
        total = sum(cnt.values())
        out.append({**g, "demo": bool(g["demo"]), "enabled": bool(g["enabled"]), "question_count": total,
                    "counts": {d: cnt.get(d, 0) for d in DIFFS}, "playable": bool(g["enabled"]) and total >= 10,
                    "difficulties": ["mixed", *DIFFS]})
    return out


@app.get("/api/health")
def health():
    return {"ok": True, "live_rooms": sum(1 for r in engine.rooms.values() if r.phase != "finished"),
            "connections": sum(len(r.conns) for r in engine.rooms.values())}


@app.get("/api/games")
def games():
    return games_list()


@app.get("/api/demo/accounts")
def demo_accounts():
    if not DEMO_MODE:
        return []
    return [{k: a[k] for k in ("email", "password", "label", "note", "role")} for a in seed.DEMO_ACCOUNTS]


@app.get("/api/demo/interview-roulette")
def solo_demo():
    qs = engine.pick_questions("interview-roulette", 10, "mixed")
    return [{**q, "subtopic_label": q["topic"]} for q in qs]


def get_room(code) -> engine.Room:
    r = engine.rooms.get(code.upper())
    if not r:
        raise HTTPException(404, "We couldn't find that room. Check the code with your trainer.")
    return r


@app.get("/api/rooms/{code}")
async def room_info(code: str):
    r = get_room(code)
    return {"code": r.code, "game_title": r.game_title, "phase": r.phase}


class JoinIn(BaseModel):
    nickname: str = Field(max_length=40)
    learner_code: str | None = Field(default=None, max_length=40)


@app.post("/api/rooms/{code}/join")
async def join(code: str, body: JoinIn, request: Request):
    ip = client_ip(request)
    now = time.time()
    hits = [t for t in _join_hits.get(ip, []) if now - t < 60]
    if len(hits) > 120:
        raise HTTPException(429, "Too many join attempts from this network. Please wait a minute.")
    _join_hits[ip] = hits + [now]
    r = get_room(code)
    try:
        p = r.add_player(body.nickname, body.learner_code)
    except ValueError as e:
        raise HTTPException(400, str(e))
    return {"token": p.token, "nickname": p.nickname}


@app.get("/api/rooms/{code}/my-results")
async def my_results(code: str, request: Request):
    r = get_room(code)
    p = r.by_token.get(request.headers.get("x-player-token", ""))
    if not p:
        raise HTTPException(401, "Please rejoin the room.")
    if r.phase != "finished":
        raise HTTPException(400, "Results are available when the game ends.")
    return r.player_results(p)


# ---------------------------------------------------------------- trainer
class RoomIn(BaseModel):
    game_id: str
    length: int = Field(ge=5, le=30)
    difficulty: str
    timer: int = Field(ge=0, le=60)


@app.post("/api/trainer/rooms")
async def create_room(body: RoomIn, u=Depends(current_user)):
    lic = security.licence_state(branch_row(u["branch_id"]))
    if not lic["ok"]:
        raise HTTPException(403, lic["message"])
    g = next((g for g in games_list() if g["id"] == body.game_id), None)
    if not g or not g["playable"]:
        raise HTTPException(400, "This game isn't ready to play yet.")
    if body.difficulty not in ("mixed", *DIFFS) or body.timer not in (0, 15, 20, 30):
        raise HTTPException(400, "Invalid game settings.")
    qs = engine.pick_questions(g["id"], body.length, body.difficulty)
    if len(qs) < body.length:
        raise HTTPException(400, f"Only {len(qs)} active questions are available for this game.")
    code = engine.new_code()
    engine.rooms[code] = engine.Room(code, g, qs, body.length, body.difficulty, body.timer, u, u["branch_id"])
    db.audit(u, "room.created", f"{code} · {g['title']} · {body.length} Qs · {body.difficulty} · timer {body.timer or 'off'}")
    return {"code": code}


@app.get("/api/trainer/rooms")
async def my_rooms(u=Depends(current_user)):
    live = [r for r in engine.rooms.values() if r.trainer_id == u["id"]]
    out = [{"code": r.code, "game_title": r.game_title, "phase": r.phase, "player_count": len(r.players),
            "settings": {"length": r.length, "difficulty": r.difficulty, "timer": r.timer},
            "created_at": dt.datetime.fromtimestamp(r.created_at, dt.timezone.utc).isoformat(timespec="seconds")} for r in live]
    codes = {o["code"] for o in out}
    for s in db.q("SELECT * FROM game_sessions WHERE trainer_id=? AND room_code IS NOT NULL ORDER BY finished_at DESC LIMIT 10", u["id"]):
        if s["room_code"] not in codes:
            out.append({"code": s["room_code"], "game_title": s["game_title"], "phase": "finished", "player_count": s["participants"],
                        "settings": {"length": s["length"], "difficulty": s["difficulty"], "timer": s["timer"]}, "created_at": s["finished_at"],
                        "closed": s["room_code"] not in engine.rooms})
    out.sort(key=lambda o: o["created_at"], reverse=True)
    return out[:12]


def owned_room(code, u):
    r = get_room(code)
    if u["role"] != "admin" and r.trainer_id != u["id"]:
        raise HTTPException(403, "This room belongs to another trainer.")
    return r


@app.get("/api/trainer/rooms/{code}/state")
async def trainer_state(code: str, u=Depends(current_user)):
    return owned_room(code, u).trainer_view()


class BotsIn(BaseModel):
    count: int = Field(default=10, ge=1, le=40)


@app.post("/api/trainer/rooms/{code}/add_bots")
async def add_bots(code: str, body: BotsIn, u=Depends(current_user)):
    if not DEMO_MODE:
        raise HTTPException(404, "Not found")
    r = owned_room(code, u)
    n = r.add_bots(body.count)
    return {"added": n, "state": r.trainer_view()}


@app.post("/api/trainer/rooms/{code}/{action}")
async def room_action(code: str, action: str, u=Depends(current_user)):
    r = owned_room(code, u)
    fn = {"start": r.start, "pause": r.pause, "resume": r.resume, "reveal": r.reveal, "standings": r.standings,
          "next": r.next, "end": r.end}.get(action)
    if not fn:
        raise HTTPException(404, "Unknown action.")
    try:
        fn()
    except ValueError as e:
        raise HTTPException(400, str(e))
    if action in ("start", "end"):
        db.audit(u, f"room.{action}", f"{r.code} · {len(r.players)} participants")
    return r.trainer_view()


@app.get("/api/trainer/rooms/{code}/results")
async def room_results(code: str, u=Depends(current_user)):
    r = owned_room(code, u)
    if r.phase != "finished" or not r.session_id:
        raise HTTPException(400, "Results are saved when the game ends.")
    s = db.one("SELECT * FROM game_sessions WHERE id=?", r.session_id)
    parts = []
    for row in r.leaderboard():
        p = next(p for p in r.players.values() if p.nickname == row["nickname"])
        res = r.player_results(p)
        parts.append({"player_id": p.id, "position": row["rank"], "nickname": p.nickname, "coins": p.coins, "answered": res["answered"],
                      "questions_played": res["questions_played"], "correct": res["correct"], "incorrect": res["incorrect"],
                      "accuracy": res["accuracy"]})
    return {"session_id": s["id"], "finished_at": s["finished_at"], "difficulty": s["difficulty"], "length": s["length"],
            "timer": s["timer"], "participants": parts, "question_ids": [q["id"] for q in json.loads(s["questions_json"])]}


@app.get("/api/trainer/reports")
def trainer_reports(game_id: str | None = None, branch_id: str | None = None, u=Depends(current_user)):
    rep = reports.build(u, game_id, branch_id)
    rep["scope"] = "All branches" if u["role"] == "admin" and not branch_id else (branch_row(branch_id or u["branch_id"]) or {}).get("name", "")
    return rep


@app.get("/api/trainer/reports/export")
def trainer_export(kind: str = "learners", game_id: str | None = None, learner: str | None = None, branch_id: str | None = None,
                   u=Depends(current_user)):
    text = reports.export_csv(u, kind, game_id, learner, branch_id)
    db.audit(u, "report.export", f"{kind} CSV{' · ' + learner if learner else ''}")
    return PlainTextResponse(text, media_type="text/csv", headers={"Content-Disposition": f'attachment; filename="{kind}.csv"'})


# ---------------------------------------------------------------- admin: overview
@app.get("/api/admin/overview")
def admin_overview(u=Depends(require_admin)):
    since = (dt.datetime.now(dt.timezone.utc) - dt.timedelta(days=30)).isoformat(timespec="seconds")
    s30 = db.one("SELECT COUNT(*) n, COALESCE(SUM(participants),0) p FROM game_sessions WHERE finished_at>=?", since)
    branches = db.q("SELECT b.*, o.name org_name FROM branches b JOIN orgs o ON o.id=b.org_id")
    states = [security.licence_state(b) for b in branches]
    live = []
    for r in engine.rooms.values():
        if r.phase == "finished":
            continue
        br = branch_row(r.branch_id)
        live.append({"code": r.code, "game_title": r.game_title, "trainer": r.trainer_name, "branch": f"{br['org_name']} – {br['name']}" if br else "Admin",
                     "players": len(r.players), "connected": sum(1 for p in r.players.values() if p.conns or p.sim), "phase": r.phase,
                     "q": f"{max(r.q_index, 0) + (1 if r.q_index >= 0 else 0)}/{len(r.questions)}", "paused": r.paused})
    return {"live_rooms": live, "live_players": sum(x["players"] for x in live),
            "sessions_30d": s30["n"], "participants_30d": s30["p"],
            "questions": db.one("SELECT COUNT(*) n FROM questions WHERE active=1")["n"],
            "games_ready": sum(1 for g in games_list() if g["playable"]),
            "trainers": db.one("SELECT COUNT(*) n FROM users WHERE role='trainer' AND active=1")["n"],
            "branches_active": sum(1 for s in states if s["status"] == "active"),
            "branches_attention": sum(1 for s in states if s["status"] != "active" or (s["days_left"] is not None and s["days_left"] <= 30))}


# ---------------------------------------------------------------- admin: games & questions
class GameIn(BaseModel):
    title: str | None = Field(default=None, max_length=60)
    label: str | None = Field(default=None, max_length=40)
    subtitle: str | None = Field(default=None, max_length=120)
    description: str | None = Field(default=None, max_length=300)
    number: int | None = Field(default=None, ge=0, le=99)
    enabled: bool | None = None


@app.get("/api/admin/games")
def admin_games(u=Depends(require_admin)):
    return games_list()


@app.patch("/api/admin/games/{gid}")
def admin_game_update(gid: str, body: GameIn, u=Depends(require_admin)):
    if not db.one("SELECT id FROM games WHERE id=?", gid):
        raise HTTPException(404, "Game not found.")
    fields = body.model_dump(exclude_none=True)
    for k, v in fields.items():
        db.run(f"UPDATE games SET {k}=? WHERE id=?", int(v) if isinstance(v, bool) else v, gid)
    db.audit(u, "game.updated", f"{gid}: {', '.join(fields)}")
    return next(g for g in games_list() if g["id"] == gid)


class QuestionIn(BaseModel):
    game_id: str
    topic: str = Field(max_length=40)
    difficulty: str
    question: str = Field(max_length=300)
    options: list[str]
    correct_index: int
    explanation: str = Field(max_length=600)
    active: bool = True


def validate_question(d):
    errs = []
    for k in ("topic", "question", "explanation"):
        if not str(d.get(k) or "").strip():
            errs.append(f"{k} is required")
    diff = DIFF_ALIASES.get(str(d.get("difficulty") or "").strip().lower())
    if not diff:
        errs.append("difficulty must be Foundation, Intermediate or Advanced")
    opts = [str(o or "").strip() for o in d.get("options") or []]
    if len(opts) != 4 or any(not o for o in opts):
        errs.append("four answer options are required")
    elif len({o.lower() for o in opts}) < 4:
        errs.append("answer options must be different")
    ci = d.get("correct_index")
    if not isinstance(ci, int) or not 0 <= ci <= 3:
        errs.append("correct answer must be A, B, C or D")
    if len(str(d.get("question") or "")) > 300:
        errs.append("question is longer than 300 characters")
    if len(str(d.get("explanation") or "")) > 600:
        errs.append("explanation is longer than 600 characters")
    return errs, diff, opts


def prefix_for(game_id):
    g = db.one("SELECT title FROM games WHERE id=?", game_id)
    return "".join(w[0] for w in (g["title"] if g else game_id).split()[:3]).upper()


def q_out(r):
    return {**r, "options": json.loads(r["options"]), "active": bool(r["active"])}


@app.get("/api/admin/questions")
def admin_questions(game_id: str = "interview-roulette", search: str = "", difficulty: str = "", topic: str = "", status: str = "all",
                    page: int = 1, page_size: int = 25, u=Depends(require_admin)):
    page_size = max(5, min(page_size, 100))
    where, args = ["game_id=?"], [game_id]
    if search.strip():
        where.append("(question LIKE ? OR id LIKE ? OR explanation LIKE ?)")
        args += [f"%{search.strip()}%"] * 3
    if difficulty in DIFFS:
        where.append("difficulty=?")
        args.append(difficulty)
    if topic:
        where.append("topic=?")
        args.append(topic)
    if status in ("active", "inactive"):
        where.append("active=?")
        args.append(1 if status == "active" else 0)
    w = " AND ".join(where)
    total = db.one(f"SELECT COUNT(*) n FROM questions WHERE {w}", *args)["n"]
    rows = db.q(f"SELECT * FROM questions WHERE {w} ORDER BY CASE difficulty WHEN 'foundation' THEN 0 WHEN 'intermediate' THEN 1 ELSE 2 END, id LIMIT ? OFFSET ?",
                *args, page_size, (max(page, 1) - 1) * page_size)
    stats = db.q("SELECT difficulty, active, COUNT(*) n FROM questions WHERE game_id=? GROUP BY difficulty, active", game_id)
    return {"items": [q_out(r) for r in rows], "total": total, "page": page, "page_size": page_size,
            "topics": [r["topic"] for r in db.q("SELECT DISTINCT topic FROM questions WHERE game_id=? ORDER BY topic", game_id)],
            "stats": stats}


@app.post("/api/admin/questions")
def admin_question_create(body: QuestionIn, u=Depends(require_admin)):
    errs, diff, opts = validate_question(body.model_dump())
    if errs:
        raise HTTPException(400, "; ".join(errs).capitalize() + ".")
    qid = f"{prefix_for(body.game_id)}-{uuid.uuid4().hex[:5].upper()}"
    db.run("INSERT INTO questions(id,game_id,topic,difficulty,question,options,correct_index,explanation,active,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?)",
           qid, body.game_id, body.topic.strip(), diff, body.question.strip(), json.dumps(opts), body.correct_index, body.explanation.strip(),
           int(body.active), db.now_iso())
    db.audit(u, "question.created", qid)
    return q_out(db.one("SELECT * FROM questions WHERE id=?", qid))


@app.put("/api/admin/questions/{qid}")
def admin_question_update(qid: str, body: QuestionIn, u=Depends(require_admin)):
    if not db.one("SELECT id FROM questions WHERE id=?", qid):
        raise HTTPException(404, "Question not found.")
    errs, diff, opts = validate_question(body.model_dump())
    if errs:
        raise HTTPException(400, "; ".join(errs).capitalize() + ".")
    db.run("UPDATE questions SET topic=?,difficulty=?,question=?,options=?,correct_index=?,explanation=?,active=?,updated_at=? WHERE id=?",
           body.topic.strip(), diff, body.question.strip(), json.dumps(opts), body.correct_index, body.explanation.strip(), int(body.active),
           db.now_iso(), qid)
    db.audit(u, "question.updated", qid)
    return q_out(db.one("SELECT * FROM questions WHERE id=?", qid))


@app.delete("/api/admin/questions/{qid}")
def admin_question_delete(qid: str, u=Depends(require_admin)):
    db.run("DELETE FROM questions WHERE id=?", qid)
    db.audit(u, "question.deleted", qid)
    return {"ok": True}


CSV_COLUMNS = ["question_id", "topic", "difficulty", "question", "option_a", "option_b", "option_c", "option_d", "correct", "explanation", "active"]


def _questions_csv(rows):
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(CSV_COLUMNS)
    for r in rows:
        o = json.loads(r["options"]) if isinstance(r["options"], str) else r["options"]
        w.writerow([r["id"], r["topic"], r["difficulty"].capitalize(), r["question"], *o, "ABCD"[r["correct_index"]], r["explanation"],
                    "yes" if r["active"] else "no"])
    return buf.getvalue()


@app.get("/api/admin/questions/export")
def admin_questions_export(game_id: str = "interview-roulette", u=Depends(require_admin)):
    rows = db.q("SELECT * FROM questions WHERE game_id=? ORDER BY id", game_id)
    return PlainTextResponse(_questions_csv(rows), media_type="text/csv",
                             headers={"Content-Disposition": f'attachment; filename="{game_id}-questions.csv"'})


@app.get("/api/admin/questions/template")
def admin_questions_template(u=Depends(require_admin)):
    sample = [{"id": "", "topic": "First impressions", "difficulty": "foundation", "question": "What time should you arrive for an interview?",
               "options": ["10–15 minutes early", "Exactly on time", "An hour early", "Whenever suits you"], "correct_index": 0,
               "explanation": "Arriving 10–15 minutes early gives you time to settle and sign in.", "active": 1}]
    return PlainTextResponse(_questions_csv(sample), media_type="text/csv", headers={"Content-Disposition": 'attachment; filename="question-template.csv"'})


class ImportIn(BaseModel):
    game_id: str
    csv_text: str = Field(max_length=6_000_000)
    dry_run: bool = False


@app.post("/api/admin/questions/import")
def admin_questions_import(body: ImportIn, u=Depends(require_admin)):
    t0 = time.perf_counter()
    if not db.one("SELECT id FROM games WHERE id=?", body.game_id):
        raise HTTPException(404, "Game not found.")
    text = body.csv_text.lstrip("﻿")
    try:
        dialect = csv.Sniffer().sniff(text[:4096], delimiters=",;\t")
    except csv.Error:
        dialect = csv.excel
    reader = csv.DictReader(io.StringIO(text), dialect=dialect)
    if not reader.fieldnames:
        raise HTTPException(400, "The file is empty.")
    cols = {re.sub(r"[^a-z_]", "", (c or "").strip().lower().replace(" ", "_")): c for c in reader.fieldnames}
    missing = [c for c in CSV_COLUMNS if c not in cols and c not in ("question_id", "active")]
    if missing:
        raise HTTPException(400, f"Missing column(s): {', '.join(missing)}. Download the template to see the expected format.")
    existing = {r["id"]: r["game_id"] for r in db.q("SELECT id, game_id FROM questions")}
    prefix = prefix_for(body.game_id)
    errors, valid = [], []
    seen_ids, seen_text = set(), set()
    total = 0
    for i, row in enumerate(reader, start=2):
        total += 1
        get = lambda k: (row.get(cols.get(k, ""), "") or "").strip()
        if not any(get(k) for k in CSV_COLUMNS):
            total -= 1
            continue
        corr = get("correct").upper()
        opts = [get(f"option_{x}") for x in "abcd"]
        ci = "ABCD".index(corr) if corr in ("A", "B", "C", "D") else (int(corr) - 1 if corr in ("1", "2", "3", "4") else
             next((k for k, o in enumerate(opts) if o and o.lower() == corr.lower()), None))
        d = {"topic": get("topic"), "difficulty": get("difficulty"), "question": get("question"), "options": opts, "correct_index": ci,
             "explanation": get("explanation")}
        errs, diff, opts = validate_question(d)
        qid = get("question_id")
        if qid and qid in existing and existing[qid] != body.game_id:
            errs.append(f"question_id {qid} belongs to another game")
        if qid and qid in seen_ids:
            errs.append(f"question_id {qid} appears twice in the file")
        key = d["question"].lower()
        if key and key in seen_text:
            errs.append("duplicate question text in the file")
        if errs:
            errors.append({"row": i, "message": "; ".join(errs)})
            continue
        seen_ids.add(qid)
        seen_text.add(key)
        active = get("active").lower() not in ("no", "n", "false", "0", "inactive")
        valid.append((qid or f"{prefix}-{uuid.uuid4().hex[:6].upper()}", d["topic"], diff, d["question"], json.dumps(opts), ci, d["explanation"], int(active)))
    created = sum(1 for v in valid if v[0] not in existing)
    updated = len(valid) - created
    if not body.dry_run and valid:
        now = db.now_iso()
        with db.tx() as c:
            c.executemany(
                "INSERT INTO questions(id,game_id,topic,difficulty,question,options,correct_index,explanation,active,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?) "
                "ON CONFLICT(id) DO UPDATE SET topic=excluded.topic,difficulty=excluded.difficulty,question=excluded.question,options=excluded.options,"
                "correct_index=excluded.correct_index,explanation=excluded.explanation,active=excluded.active,updated_at=excluded.updated_at",
                [(v[0], body.game_id, *v[1:], now) for v in valid])
        db.audit(u, "questions.imported", f"{body.game_id}: {created} new, {updated} updated, {len(errors)} rows rejected")
    return {"total_rows": total, "valid": len(valid), "created": created, "updated": updated, "error_count": len(errors),
            "errors": errors[:100], "dry_run": body.dry_run, "duration_ms": round((time.perf_counter() - t0) * 1000)}


# ---------------------------------------------------------------- admin: organisations, branches, licences
@app.get("/api/admin/orgs")
def admin_orgs(u=Depends(require_admin)):
    orgs = db.q("SELECT * FROM orgs ORDER BY name")
    branches = db.q("SELECT * FROM branches ORDER BY name")
    trainers = db.q("SELECT id,email,name,branch_id,active,last_login_at FROM users WHERE role='trainer'")
    stats = {r["branch_id"]: r for r in db.q("SELECT branch_id, COUNT(*) n, MAX(finished_at) last FROM game_sessions GROUP BY branch_id")}
    live = {}
    for r in engine.rooms.values():
        if r.phase != "finished":
            live[r.branch_id] = live.get(r.branch_id, 0) + 1
    out = []
    for o in orgs:
        bl = []
        for b in [b for b in branches if b["org_id"] == o["id"]]:
            ts = [t for t in trainers if t["branch_id"] == b["id"]]
            bl.append({**b, "licence": security.licence_state(b), "trainers": ts, "seats_used": sum(1 for t in ts if t["active"]),
                       "sessions": stats.get(b["id"], {}).get("n", 0), "last_session": stats.get(b["id"], {}).get("last"), "live_rooms": live.get(b["id"], 0)})
        out.append({**o, "branches": bl})
    return out


class OrgIn(BaseModel):
    name: str = Field(min_length=2, max_length=80)


@app.post("/api/admin/orgs")
def admin_org_create(body: OrgIn, u=Depends(require_admin)):
    oid = "org-" + db.new_id()
    db.run("INSERT INTO orgs VALUES(?,?,?)", oid, body.name.strip(), db.now_iso())
    db.audit(u, "org.created", body.name)
    return {"id": oid}


class BranchIn(BaseModel):
    org_id: str
    name: str = Field(min_length=2, max_length=80)
    max_trainers: int = Field(default=3, ge=1, le=100)
    months: int = Field(default=12, ge=1, le=36)


@app.post("/api/admin/branches")
def admin_branch_create(body: BranchIn, u=Depends(require_admin)):
    bid = "br-" + db.new_id()
    exp = (dt.date.today() + dt.timedelta(days=round(body.months * 30.44))).isoformat()
    db.run("INSERT INTO branches VALUES(?,?,?,?,?,?,?)", bid, body.org_id, body.name.strip(), "active", exp, body.max_trainers, db.now_iso())
    db.audit(u, "branch.created", f"{body.name} · {body.max_trainers} seats · expires {exp}")
    return {"id": bid}


class BranchPatch(BaseModel):
    name: str | None = Field(default=None, max_length=80)
    max_trainers: int | None = Field(default=None, ge=1, le=100)
    licence_expires: str | None = None


@app.patch("/api/admin/branches/{bid}")
def admin_branch_update(bid: str, body: BranchPatch, u=Depends(require_admin)):
    b = db.one("SELECT * FROM branches WHERE id=?", bid)
    if not b:
        raise HTTPException(404, "Branch not found.")
    if body.max_trainers is not None:
        used = db.one("SELECT COUNT(*) n FROM users WHERE branch_id=? AND active=1", bid)["n"]
        if body.max_trainers < used:
            raise HTTPException(400, f"{used} trainers are active on this branch. Deactivate some before reducing seats.")
    if body.licence_expires:
        dt.date.fromisoformat(body.licence_expires)
    for k, v in body.model_dump(exclude_none=True).items():
        db.run(f"UPDATE branches SET {k}=? WHERE id=?", v, bid)
    db.audit(u, "branch.updated", f"{b['name']}: {body.model_dump(exclude_none=True)}")
    return {"ok": True}


class LicenceIn(BaseModel):
    action: str
    months: int = Field(default=12, ge=1, le=36)


@app.post("/api/admin/branches/{bid}/licence")
def admin_licence(bid: str, body: LicenceIn, u=Depends(require_admin)):
    b = db.one("SELECT * FROM branches WHERE id=?", bid)
    if not b:
        raise HTTPException(404, "Branch not found.")
    if body.action == "suspend":
        db.run("UPDATE branches SET licence_status='suspended' WHERE id=?", bid)
        msg = "Licence suspended – trainers can no longer host new games."
    elif body.action == "activate":
        db.run("UPDATE branches SET licence_status='active' WHERE id=?", bid)
        msg = "Licence activated."
    elif body.action == "renew":
        start = max(dt.date.today(), dt.date.fromisoformat(b["licence_expires"]))
        exp = (start + dt.timedelta(days=round(body.months * 30.44))).isoformat()
        db.run("UPDATE branches SET licence_expires=?, licence_status='active' WHERE id=?", exp, bid)
        msg = f"Licence renewed until {dt.date.fromisoformat(exp).strftime('%d %b %Y')}."
    else:
        raise HTTPException(400, "Unknown licence action.")
    db.audit(u, f"licence.{body.action}", f"{b['name']}: {msg}")
    return {"ok": True, "message": msg}


# ---------------------------------------------------------------- admin: trainers
class TrainerIn(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    email: str = Field(max_length=200)
    branch_id: str


def seats_check(branch_id, exclude_user=None):
    b = db.one("SELECT * FROM branches WHERE id=?", branch_id)
    if not b:
        raise HTTPException(404, "Branch not found.")
    used = db.one("SELECT COUNT(*) n FROM users WHERE branch_id=? AND active=1 AND id IS NOT ?", branch_id, exclude_user)["n"]
    if used >= b["max_trainers"]:
        raise HTTPException(400, f"{b['name']} has used all {b['max_trainers']} trainer seats on its licence. Add seats or deactivate a trainer first.")


@app.get("/api/admin/trainers")
def admin_trainers(u=Depends(require_admin)):
    rows = db.q("SELECT u.id,u.email,u.name,u.branch_id,u.active,u.last_login_at,u.last_login_device,b.name branch_name,o.name org_name "
                "FROM users u LEFT JOIN branches b ON b.id=u.branch_id LEFT JOIN orgs o ON o.id=b.org_id WHERE u.role='trainer' ORDER BY o.name,b.name,u.name")
    online = {r["user_id"] for r in db.q("SELECT user_id FROM sessions WHERE expires_at>?", db.now_iso())}
    return [{**r, "active": bool(r["active"]), "signed_in": r["id"] in online} for r in rows]


@app.post("/api/admin/trainers")
def admin_trainer_create(body: TrainerIn, u=Depends(require_admin)):
    email = body.email.strip().lower()
    if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email):
        raise HTTPException(400, "Please enter a valid email address.")
    if db.one("SELECT id FROM users WHERE email=?", email):
        raise HTTPException(400, "A user with that email already exists.")
    seats_check(body.branch_id)
    pw = security.temp_password()
    uid = "u-" + db.new_id()
    db.run("INSERT INTO users(id,email,name,role,branch_id,password_hash,must_change_password,created_at) VALUES(?,?,?,?,?,?,1,?)",
           uid, email, body.name.strip(), "trainer", body.branch_id, security.hash_password(pw), db.now_iso())
    db.audit(u, "trainer.created", f"{email} → {body.branch_id}")
    return {"id": uid, "temp_password": pw}


class TrainerPatch(BaseModel):
    active: bool | None = None
    branch_id: str | None = None
    name: str | None = Field(default=None, max_length=80)


@app.patch("/api/admin/trainers/{uid}")
def admin_trainer_update(uid: str, body: TrainerPatch, u=Depends(require_admin)):
    t = db.one("SELECT * FROM users WHERE id=? AND role='trainer'", uid)
    if not t:
        raise HTTPException(404, "Trainer not found.")
    if body.active is True and not t["active"]:
        seats_check(body.branch_id or t["branch_id"], uid)
    if body.branch_id and body.branch_id != t["branch_id"] and t["active"]:
        seats_check(body.branch_id, uid)
    for k, v in body.model_dump(exclude_none=True).items():
        db.run(f"UPDATE users SET {k}=? WHERE id=?", int(v) if isinstance(v, bool) else v, uid)
    if body.active is False:
        db.run("DELETE FROM sessions WHERE user_id=?", uid)
    db.audit(u, "trainer.updated", f"{t['email']}: {body.model_dump(exclude_none=True)}")
    return {"ok": True}


@app.post("/api/admin/trainers/{uid}/reset-password")
def admin_trainer_reset(uid: str, u=Depends(require_admin)):
    t = db.one("SELECT * FROM users WHERE id=? AND role='trainer'", uid)
    if not t:
        raise HTTPException(404, "Trainer not found.")
    pw = security.temp_password()
    db.run("UPDATE users SET password_hash=?, must_change_password=1 WHERE id=?", security.hash_password(pw), uid)
    db.run("DELETE FROM sessions WHERE user_id=?", uid)
    db.audit(u, "trainer.password_reset", t["email"])
    return {"temp_password": pw}


@app.post("/api/admin/trainers/{uid}/signout")
def admin_trainer_signout(uid: str, u=Depends(require_admin)):
    db.run("DELETE FROM sessions WHERE user_id=?", uid)
    db.audit(u, "trainer.signed_out", uid)
    return {"ok": True}


# ---------------------------------------------------------------- admin: privacy & audit
@app.get("/api/admin/privacy")
def admin_privacy(u=Depends(require_admin)):
    s = db.one("SELECT COUNT(*) n, MIN(finished_at) oldest FROM game_sessions")
    return {"retention_months": db.get_setting("retention_months", 12), "sessions": s["n"], "oldest_session": s["oldest"],
            "participant_records": db.one("SELECT COUNT(*) n FROM session_players")["n"],
            "learner_codes": db.one("SELECT COUNT(DISTINCT learner_code) n FROM session_players WHERE learner_code IS NOT NULL")["n"],
            "answers": db.one("SELECT COUNT(*) n FROM answers")["n"]}


class RetentionIn(BaseModel):
    retention_months: int = Field(ge=1, le=84)


@app.put("/api/admin/privacy")
def admin_privacy_update(body: RetentionIn, u=Depends(require_admin)):
    db.set_setting("retention_months", body.retention_months)
    db.audit(u, "privacy.retention_changed", f"{body.retention_months} months")
    return {"ok": True}


@app.post("/api/admin/privacy/apply-retention")
def admin_apply_retention(u=Depends(require_admin)):
    months = db.get_setting("retention_months", 12)
    cutoff = (dt.datetime.now(dt.timezone.utc) - dt.timedelta(days=round(months * 30.44))).isoformat(timespec="seconds")
    n = db.one("SELECT COUNT(*) n FROM game_sessions WHERE finished_at<?", cutoff)["n"]
    db.run("DELETE FROM game_sessions WHERE finished_at<?", cutoff)
    db.audit(u, "privacy.retention_applied", f"Deleted {n} sessions older than {months} months")
    return {"deleted_sessions": n}


class EraseIn(BaseModel):
    learner_code: str = Field(min_length=2, max_length=40)


@app.get("/api/admin/privacy/learner")
def admin_learner_lookup(learner_code: str, u=Depends(require_admin)):
    code = learner_code.strip().upper()
    rows = db.q("SELECT p.nickname, s.finished_at, s.game_title, b.name branch FROM session_players p JOIN game_sessions s ON s.id=p.session_id "
                "LEFT JOIN branches b ON b.id=s.branch_id WHERE p.learner_code=? ORDER BY s.finished_at", code)
    return {"learner_code": code, "sessions": rows}


@app.get("/api/admin/privacy/export")
def admin_learner_export(learner_code: str, u=Depends(require_admin)):
    code = learner_code.strip().upper()
    text = reports.export_csv(u, "answers", learner=f"LC:{code}")
    db.audit(u, "privacy.subject_access_export", code)
    return PlainTextResponse(text, media_type="text/csv", headers={"Content-Disposition": f'attachment; filename="learner-{code}.csv"'})


@app.post("/api/admin/privacy/erase")
def admin_erase(body: EraseIn, u=Depends(require_admin)):
    code = body.learner_code.strip().upper()
    n = db.one("SELECT COUNT(*) n FROM session_players WHERE learner_code=?", code)["n"]
    db.run("DELETE FROM session_players WHERE learner_code=?", code)
    db.audit(u, "privacy.erasure", f"{code}: {n} participant records and their answers deleted")
    return {"deleted_records": n}


@app.get("/api/admin/audit")
def admin_audit(limit: int = 100, u=Depends(require_admin)):
    return db.q("SELECT * FROM audit_log ORDER BY id DESC LIMIT ?", max(1, min(limit, 500)))


@app.post("/api/admin/reset-demo")
async def admin_reset(u=Depends(require_admin)):
    if not DEMO_MODE:
        raise HTTPException(404, "Not found")
    for r in list(engine.rooms.values()):
        r.phase = "finished"
    engine.rooms.clear()
    seed.reset()
    return {"ok": True}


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
        await ws.send_json({"type": "error", "code": "not_found", "message": "This room has closed or the code is wrong."})
        await ws.close(code=4404)
        return
    role = ws.query_params.get("role", "player")
    player = None
    if role == "trainer":
        u, reason = security.user_for_token(ws.cookies.get(security.COOKIE))
        if not u or (u["role"] != "admin" and u["id"] != room.trainer_id):
            await ws.send_json({"type": "error", "code": "forbidden", "message": reason or "Not allowed."})
            await ws.close(code=4403)
            return
        conn = engine.Conn(ws, "trainer")
    else:
        try:
            hello = await asyncio.wait_for(ws.receive_json(), timeout=10)
            player = room.by_token.get(str(hello.get("token", "")))
        except Exception:
            player = None
        if not player:
            await ws.send_json({"type": "error", "code": "not_joined", "message": "Please join the room again."})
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
