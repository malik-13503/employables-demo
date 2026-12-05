"""Creates the demo data: organisations, branch licences, accounts, games, questions and past sessions."""
import datetime as dt
import json
import os
import random
import uuid

import db
import security
from seed_data import GAMES, interview_roulette_questions

ADMIN_PASSWORD = os.environ.get("DEMO_ADMIN_PASSWORD", "Admin-Demo-2026")
TRAINER_PASSWORD = os.environ.get("DEMO_TRAINER_PASSWORD", "Trainer-Demo-2026")

DEMO_ACCOUNTS = [
    {"email": "admin@employables.demo", "password": ADMIN_PASSWORD, "role": "admin", "name": "Platform Admin",
     "label": "Admin (you)", "note": "Sees every branch: host games and compare reports across branches"},
    {"email": "trainer.leeds@employables.demo", "password": TRAINER_PASSWORD, "role": "trainer", "name": "Jo Patel",
     "branch": "leeds", "label": "Trainer – Leeds branch", "note": "Active licence, has past results"},
    {"email": "trainer.manchester@employables.demo", "password": TRAINER_PASSWORD, "role": "trainer", "name": "Sam Okafor",
     "branch": "manchester", "label": "Trainer – Manchester branch", "note": "Licence due for renewal soon"},
    {"email": "trainer.bradford@employables.demo", "password": TRAINER_PASSWORD, "role": "trainer", "name": "Alex Reid",
     "branch": "bradford", "label": "Trainer – suspended branch", "note": "Shows what happens when a licence is suspended"},
]

NICKS = ["QuickThinker", "SkyHigh", "NovaStar", "Blaze", "Pixel", "Rocket", "Sunny", "Echo", "Maverick", "Comet", "Breeze",
         "Ace", "Jazz", "Orbit", "Spark", "Tiger", "Maple", "Frost", "Atlas", "Ember", "Raven", "Bolt", "Clover", "Zen"]


def reset():
    db.init()
    if True:
        c = db.conn()
        for t in ["answers", "session_players", "game_sessions", "questions", "games", "sessions", "session_notices", "users",
                  "branches", "orgs", "audit_log", "settings"]:
            c.execute(f"DELETE FROM {t}")
    seed()


def seed():
    db.init()
    if db.one("SELECT id FROM users LIMIT 1"):
        return
    today = dt.date.today()
    now = db.now_iso()
    with db.tx() as c:
        c.execute("INSERT INTO orgs VALUES(?,?,?)", ("org-demo", "Demo Training Group", now))
        c.execute("INSERT INTO orgs VALUES(?,?,?)", ("org-sample", "Sample Skills Hub", now))
        for bid, org, name, status, exp, seats in [
            ("leeds", "org-demo", "Leeds", "active", today + dt.timedelta(days=290), 5),
            ("manchester", "org-demo", "Manchester", "active", today + dt.timedelta(days=18), 3),
            ("bradford", "org-sample", "Bradford", "suspended", today + dt.timedelta(days=120), 2),
        ]:
            c.execute("INSERT INTO branches VALUES(?,?,?,?,?,?,?)", (bid, org, name, status, exp.isoformat(), seats, now))
        for a in DEMO_ACCOUNTS:
            c.execute("INSERT INTO users(id,email,name,role,branch_id,password_hash,created_at) VALUES(?,?,?,?,?,?,?)",
                      ("u-" + a["email"].split("@")[0].replace(".", "-"), a["email"], a["name"], a["role"], a.get("branch"),
                       security.hash_password(a["password"]), now))
        for g in GAMES:
            c.execute("INSERT INTO games(id,number,title,label,subtitle,description,demo,enabled) VALUES(?,?,?,?,?,?,?,1)",
                      (g["id"], g["number"], g["title"], g["label"], g["subtitle"], g["description"], int(g.get("demo", False))))
        for q in interview_roulette_questions():
            c.execute("INSERT INTO questions(id,game_id,topic,difficulty,question,options,correct_index,explanation,active,updated_at) VALUES(?,?,?,?,?,?,?,?,1,?)",
                      (q["id"], q["game_id"], q["topic"], q["difficulty"], q["question"], json.dumps(q["options"]), q["correct_index"], q["explanation"], now))
        c.execute("INSERT INTO settings(key,value) VALUES('retention_months', '12')")
    seed_history()
    db.audit(None, "demo.seeded", "Demo data created")


def seed_history():
    rng = random.Random(7)
    qs = interview_roulette_questions()
    by = {d: [q for q in qs if q["difficulty"] == d] for d in ("foundation", "intermediate", "advanced")}
    topics = sorted({q["topic"] for q in qs})
    diff_adj = {"foundation": 0.12, "intermediate": 0.0, "advanced": -0.14}

    def learner(code, nick):
        weak = rng.sample(topics, 2)
        return {"code": code, "nick": nick, "skill": rng.uniform(0.52, 0.86), "weak": weak, "gain": rng.uniform(0.02, 0.07)}

    plans = [
        ("leeds", "u-trainer-leeds", "LD", [36, 25, 14, 5], 8, 4),
        ("manchester", "u-trainer-manchester", "MC", [20, 9], 5, 3),
    ]
    nick_pool = NICKS[:]
    rng.shuffle(nick_pool)
    for branch, trainer, prefix, days_ago, n_linked, n_unlinked in plans:
        cohort = [learner(f"{prefix}-{i + 1:03d}", nick_pool.pop()) for i in range(n_linked)]
        for si, days in enumerate(days_ago):
            sid = uuid.uuid4().hex[:12]
            when = dt.datetime.now(dt.timezone.utc).replace(hour=10, minute=30, second=0, microsecond=0) - dt.timedelta(days=days)
            chosen = rng.sample(by["foundation"], 3) + rng.sample(by["intermediate"], 3) + rng.sample(by["advanced"], 4)
            people = [dict(p, linked=True) for p in cohort if rng.random() < 0.9]
            people += [{"code": None, "nick": rng.choice(NICKS) + str(rng.randint(2, 99)), "skill": rng.uniform(0.35, 0.8),
                        "weak": rng.sample(topics, 2), "gain": 0, "linked": False} for _ in range(n_unlinked)]
            with db.tx() as c:
                c.execute("INSERT INTO game_sessions(id,room_code,game_id,game_title,branch_id,trainer_id,length,difficulty,timer,started_at,finished_at,questions_json,participants) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)",
                          (sid, None, "interview-roulette", "Interview Roulette", branch, trainer, 10, "mixed", 20,
                           (when - dt.timedelta(minutes=12)).isoformat(timespec="seconds"), when.isoformat(timespec="seconds"),
                           json.dumps(chosen), len(people)))
                for p in people:
                    pid = uuid.uuid4().hex[:12]
                    coins, streak = 0, 0
                    rows = []
                    for qi, q in enumerate(chosen):
                        prob = p["skill"] + diff_adj[q["difficulty"]] + si * p["gain"] - (0.22 if q["topic"] in p["weak"] else 0)
                        prob = min(0.96, max(0.08, prob))
                        unanswered = rng.random() < 0.04
                        ok = (not unanswered) and rng.random() < prob
                        wrong = [i for i in range(4) if i != q["correct_index"]]
                        choice = -1 if unanswered else (q["correct_index"] if ok else rng.choice(wrong))
                        earned = 0
                        if ok:
                            streak += 1
                            earned = 100 + rng.randint(5, 50) + min(100, 25 * max(0, streak - 1))
                        else:
                            streak = 0
                        coins += earned
                        rows.append((sid, pid, qi, q["id"], q["topic"], q["difficulty"], choice, int(ok), int(ok), earned, None, rng.randint(2500, 17000)))
                    c.execute("INSERT INTO session_players(id,session_id,nickname,learner_code,coins,sim) VALUES(?,?,?,?,?,0)",
                              (pid, sid, p["nick"], p["code"], coins))
                    c.executemany("INSERT INTO answers(session_id,player_id,q_index,question_id,topic,difficulty,choice,correct,game_correct,coins,boost,answer_ms) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)", rows)


if __name__ == "__main__":
    reset()
    print("seeded", db.DB_PATH)
