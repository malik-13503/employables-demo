"""Passwords, sessions and licence checks."""
import base64
import datetime as dt
import hashlib
import hmac
import secrets
import time

import db

COOKIE = "emp_session"
SESSION_HOURS = 12
_failed = {}  # email -> [count, locked_until]
MAX_FAILS, LOCK_SECONDS = 5, 300


def hash_password(pw: str) -> str:
    salt = secrets.token_bytes(16)
    h = hashlib.scrypt(pw.encode(), salt=salt, n=2 ** 14, r=8, p=1, dklen=32)
    return "scrypt$" + base64.b64encode(salt).decode() + "$" + base64.b64encode(h).decode()


def verify_password(pw: str, stored: str) -> bool:
    try:
        _, s, h = stored.split("$")
        calc = hashlib.scrypt(pw.encode(), salt=base64.b64decode(s), n=2 ** 14, r=8, p=1, dklen=32)
        return hmac.compare_digest(calc, base64.b64decode(h))
    except Exception:
        return False


def token_hash(t: str) -> str:
    return hashlib.sha256(t.encode()).hexdigest()


def temp_password() -> str:
    words = ["River", "Maple", "Comet", "Harbour", "Falcon", "Meadow", "Summit", "Lantern", "Willow", "Quartz"]
    return f"{secrets.choice(words)}-{secrets.choice(words)}-{secrets.randbelow(9000) + 1000}"


def check_lock(email: str):
    rec = _failed.get(email)
    if rec and rec[1] > time.time():
        return int(rec[1] - time.time())
    return 0


def record_fail(email: str):
    rec = _failed.setdefault(email, [0, 0])
    rec[0] += 1
    if rec[0] >= MAX_FAILS:
        rec[0], rec[1] = 0, time.time() + LOCK_SECONDS


def clear_fails(email: str):
    _failed.pop(email, None)


def create_session(user_id: str, device: str) -> str:
    """One active session per trainer account: signing in elsewhere signs the old device out."""
    token = secrets.token_urlsafe(32)
    now = dt.datetime.now(dt.timezone.utc)
    old = db.q("SELECT token_hash FROM sessions WHERE user_id=?", user_id)
    with db.tx() as c:
        for o in old:
            c.execute("INSERT OR REPLACE INTO session_notices(token_hash,reason,at) VALUES(?,?,?)",
                      (o["token_hash"], "You were signed out because this account signed in on another device.", db.now_iso()))
        c.execute("DELETE FROM sessions WHERE user_id=?", (user_id,))
        c.execute("INSERT INTO sessions(token_hash,user_id,created_at,expires_at,device) VALUES(?,?,?,?,?)",
                  (token_hash(token), user_id, now.isoformat(timespec="seconds"),
                   (now + dt.timedelta(hours=SESSION_HOURS)).isoformat(timespec="seconds"), device[:200]))
        c.execute("UPDATE users SET last_login_at=?, last_login_device=? WHERE id=?", (db.now_iso(), device[:200], user_id))
    return token, len(old)


def user_for_token(token: str | None):
    """Returns (user, reason). reason explains a missing user (e.g. signed out elsewhere)."""
    if not token:
        return None, None
    th = token_hash(token)
    s = db.one("SELECT * FROM sessions WHERE token_hash=?", th)
    if not s:
        n = db.one("SELECT reason FROM session_notices WHERE token_hash=?", th)
        return None, (n["reason"] if n else None)
    if s["expires_at"] < db.now_iso():
        db.run("DELETE FROM sessions WHERE token_hash=?", th)
        return None, "Your session expired. Please sign in again."
    u = db.one("SELECT id,email,name,role,branch_id,active,must_change_password FROM users WHERE id=?", s["user_id"])
    if not u or not u["active"]:
        return None, "This account has been deactivated."
    return u, None


def end_session(token: str | None):
    if token:
        db.run("DELETE FROM sessions WHERE token_hash=?", token_hash(token))


def licence_state(branch: dict | None) -> dict:
    if not branch:
        return {"status": "admin", "ok": True, "days_left": None, "message": ""}
    today = dt.date.today()
    exp = dt.date.fromisoformat(branch["licence_expires"])
    days = (exp - today).days
    if branch["licence_status"] == "suspended":
        return {"status": "suspended", "ok": False, "days_left": days,
                "message": "Your branch licence is suspended. You can view past reports, but you can't host new games. Please contact your administrator."}
    if days < 0:
        return {"status": "expired", "ok": False, "days_left": days,
                "message": f"Your branch licence expired on {exp.strftime('%d %b %Y')}. Please contact your administrator to renew."}
    msg = f"Licence active until {exp.strftime('%d %b %Y')}."
    if days <= 30:
        msg = f"Licence renews soon – expires {exp.strftime('%d %b %Y')} ({days} days left)."
    return {"status": "active", "ok": True, "days_left": days, "message": msg, "expires": branch["licence_expires"]}
