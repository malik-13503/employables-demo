"""SQLite storage for the demo.

Production would use a managed database (PostgreSQL or MongoDB Atlas) hosted in the UK/EU with
encryption at rest and automated backups; SQLite keeps the demo self-contained.
"""
import contextlib
import datetime as dt
import json
import os
import sqlite3
import threading
import uuid

DB_PATH = os.environ.get("DB_PATH", os.path.join(os.path.dirname(os.path.abspath(__file__)), "data", "employables.db"))
_local = threading.local()

SCHEMA = """
CREATE TABLE IF NOT EXISTS orgs (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS branches (
  id TEXT PRIMARY KEY, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, name TEXT NOT NULL,
  licence_status TEXT NOT NULL DEFAULT 'active', licence_expires TEXT NOT NULL,
  max_trainers INTEGER NOT NULL DEFAULT 5, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL, role TEXT NOT NULL,
  branch_id TEXT REFERENCES branches(id), password_hash TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1,
  must_change_password INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, last_login_at TEXT, last_login_device TEXT
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL, expires_at TEXT NOT NULL, device TEXT
);
CREATE TABLE IF NOT EXISTS session_notices (
  token_hash TEXT PRIMARY KEY, reason TEXT NOT NULL, at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS games (
  id TEXT PRIMARY KEY, number INTEGER NOT NULL, title TEXT NOT NULL, label TEXT, subtitle TEXT, description TEXT,
  demo INTEGER NOT NULL DEFAULT 0, enabled INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS questions (
  id TEXT PRIMARY KEY, game_id TEXT NOT NULL REFERENCES games(id), topic TEXT NOT NULL, difficulty TEXT NOT NULL,
  question TEXT NOT NULL, options TEXT NOT NULL, correct_index INTEGER NOT NULL, explanation TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1, updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_questions_game ON questions(game_id, active, difficulty);
CREATE TABLE IF NOT EXISTS game_sessions (
  id TEXT PRIMARY KEY, room_code TEXT, game_id TEXT NOT NULL, game_title TEXT NOT NULL, branch_id TEXT, trainer_id TEXT,
  length INTEGER, difficulty TEXT, timer INTEGER, started_at TEXT, finished_at TEXT NOT NULL,
  questions_json TEXT NOT NULL, participants INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS ix_sessions_branch ON game_sessions(branch_id, finished_at);
CREATE TABLE IF NOT EXISTS session_players (
  id TEXT PRIMARY KEY, session_id TEXT NOT NULL REFERENCES game_sessions(id) ON DELETE CASCADE,
  nickname TEXT NOT NULL, learner_code TEXT, coins INTEGER NOT NULL DEFAULT 0, sim INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS ix_players_session ON session_players(session_id);
CREATE INDEX IF NOT EXISTS ix_players_learner ON session_players(learner_code);
CREATE TABLE IF NOT EXISTS answers (
  id INTEGER PRIMARY KEY AUTOINCREMENT, session_id TEXT NOT NULL REFERENCES game_sessions(id) ON DELETE CASCADE,
  player_id TEXT NOT NULL REFERENCES session_players(id) ON DELETE CASCADE, q_index INTEGER NOT NULL,
  question_id TEXT NOT NULL, topic TEXT NOT NULL, difficulty TEXT, choice INTEGER NOT NULL, correct INTEGER NOT NULL,
  game_correct INTEGER NOT NULL DEFAULT 0, coins INTEGER NOT NULL DEFAULT 0, boost TEXT, answer_ms INTEGER
);
CREATE INDEX IF NOT EXISTS ix_answers_session ON answers(session_id);
CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, user_id TEXT, user_email TEXT, action TEXT NOT NULL, detail TEXT
);
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
"""


def conn() -> sqlite3.Connection:
    c = getattr(_local, "c", None)
    if c is None:
        os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
        c = sqlite3.connect(DB_PATH, check_same_thread=False, isolation_level=None, timeout=10)
        c.row_factory = sqlite3.Row
        c.execute("PRAGMA journal_mode=WAL")
        c.execute("PRAGMA foreign_keys=ON")
        c.execute("PRAGMA busy_timeout=5000")
        _local.c = c
    return c


@contextlib.contextmanager
def tx():
    c = conn()
    c.execute("BEGIN IMMEDIATE")
    try:
        yield c
        c.execute("COMMIT")
    except Exception:
        c.execute("ROLLBACK")
        raise


def init():
    conn().executescript(SCHEMA)


def q(sql, *args):
    return [dict(r) for r in conn().execute(sql, args).fetchall()]


def one(sql, *args):
    r = conn().execute(sql, args).fetchone()
    return dict(r) if r else None


def run(sql, *args):
    return conn().execute(sql, args)


def now_iso():
    return dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds")


def new_id():
    return uuid.uuid4().hex[:12]


def get_setting(key, default=None):
    r = one("SELECT value FROM settings WHERE key=?", key)
    return json.loads(r["value"]) if r else default


def set_setting(key, value):
    run("INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value", key, json.dumps(value))


def audit(user, action, detail=""):
    run("INSERT INTO audit_log(at,user_id,user_email,action,detail) VALUES(?,?,?,?,?)",
        now_iso(), user.get("id") if user else None, user.get("email") if user else "system", action, detail)
