"""Learning reports. Learning score = first answers only; coins are never included."""
import csv
import io
import json
from collections import defaultdict

import db

SUPPORT_BELOW, ON_TRACK_FROM = 55, 70
TIPS = {
    "Preparation": "Practise researching an organisation and matching examples to a job advert before the next session.",
    "First impressions": "Run a short mock interview focusing on arrival, greeting and body language.",
    "Answering with STAR": "Practise two STAR answers in pairs, keeping the focus on 'I' and the actions taken.",
    "Tricky questions": "Rehearse 'Tell me about yourself' and 'What's your weakness?' with peer feedback.",
    "Your rights": "Revisit the Equality Act basics: protected characteristics and reasonable adjustments.",
    "Phone & video interviews": "Do a practice video call: camera height, lighting and looking at the lens.",
    "Pay, offers & checks": "Research typical pay for target roles and explain conditional offers and right-to-work checks.",
    "After the interview": "Draft a thank-you email together and practise asking for feedback.",
}
DIFF = {"foundation": "Foundation", "intermediate": "Intermediate", "advanced": "Advanced", "mixed": "Mixed"}


def _pct(c, n):
    return round(100 * c / n) if n else None


def _status(acc):
    if acc is None:
        return "No data"
    return "On track" if acc >= ON_TRACK_FROM else "Monitor" if acc >= SUPPORT_BELOW else "Needs support"


def _recs(topics):
    out = []
    for t in sorted([t for t in topics if t["accuracy"] is not None and t["attempted"] >= 2], key=lambda t: t["accuracy"]):
        if t["accuracy"] < ON_TRACK_FROM:
            out.append({"priority": "High" if t["accuracy"] < 50 else "Medium", "topic": t["label"],
                        "text": TIPS.get(t["topic"], "Review the questions missed in this topic together.")})
    if not out and topics:
        best = max(topics, key=lambda t: (t["accuracy"] or 0))
        out.append({"priority": "Low", "topic": best["label"], "text": "Strong results – try Advanced difficulty or a full 20-question game next."})
    return out[:3]


def load(scope, game_id=None, branch_id=None, include_sim=True):
    """scope: the signed-in user. Trainers only ever see their own branch's sessions."""
    where, args = ["1=1"], []
    if scope["role"] != "admin":
        where.append("s.branch_id IS ?")
        args.append(scope["branch_id"])
    elif branch_id:
        where.append("s.branch_id = ?")
        args.append(branch_id)
    if game_id:
        where.append("s.game_id = ?")
        args.append(game_id)
    sessions = db.q(f"SELECT s.*, b.name AS branch_name FROM game_sessions s LEFT JOIN branches b ON b.id=s.branch_id WHERE {' AND '.join(where)} ORDER BY s.finished_at DESC", *args)
    ids = [s["id"] for s in sessions]
    if not ids:
        return sessions, [], []
    ph = ",".join("?" * len(ids))
    players = db.q(f"SELECT * FROM session_players WHERE session_id IN ({ph})" + ("" if include_sim else " AND sim=0"), *ids)
    answers = db.q(f"SELECT * FROM answers WHERE session_id IN ({ph})", *ids)
    return sessions, players, answers


def build(scope, game_id=None, branch_id=None):
    sessions, players, answers = load(scope, game_id, branch_id)
    sess_by = {s["id"]: s for s in sessions}
    pl_by = {p["id"]: p for p in players}
    qtext = {}
    for s in sessions:
        for q in json.loads(s["questions_json"]):
            qtext[q["id"]] = q
    key_of = {p["id"]: (f"LC:{p['learner_code']}" if p["learner_code"] else f"P:{p['id']}") for p in players}

    learners = {}
    for p in players:
        k = key_of[p["id"]]
        L = learners.setdefault(k, {"key": k, "nickname": p["nickname"], "learner_code": p["learner_code"], "linked": bool(p["learner_code"]),
                                    "sessions": set(), "total_coins": 0, "correct": 0, "incorrect": 0, "unanswered": 0,
                                    "topics": defaultdict(lambda: [0, 0]), "by_session": defaultdict(lambda: [0, 0]), "last_date": ""})
        L["sessions"].add(p["session_id"])
        L["total_coins"] += p["coins"]
        d = sess_by[p["session_id"]]["finished_at"]
        if d >= L["last_date"]:
            L["last_date"], L["nickname"] = d, p["nickname"]

    topics = defaultdict(lambda: [0, 0])
    q_stats = defaultdict(lambda: [0, 0])
    sess_acc = defaultdict(lambda: [0, 0])
    for a in answers:
        p = pl_by.get(a["player_id"])
        if not p:
            continue
        L = learners[key_of[p["id"]]]
        if a["choice"] < 0:
            L["unanswered"] += 1
        elif a["correct"]:
            L["correct"] += 1
        else:
            L["incorrect"] += 1
        for bucket in (L["topics"][a["topic"]], topics[a["topic"]], L["by_session"][a["session_id"]], sess_acc[a["session_id"]], q_stats[a["question_id"]]):
            bucket[0] += a["correct"]
            bucket[1] += 1

    out_learners = []
    for L in learners.values():
        played = L["correct"] + L["incorrect"] + L["unanswered"]
        acc = _pct(L["correct"], played)
        tl = [{"topic": t, "label": t, "accuracy": _pct(c, n), "correct": c, "attempted": n} for t, (c, n) in sorted(L["topics"].items())]
        ranked = sorted([t for t in tl if t["attempted"] >= 2], key=lambda t: t["accuracy"])
        hist = sorted([{"session_id": sid, "date": sess_by[sid]["finished_at"], "accuracy": _pct(c, n)} for sid, (c, n) in L["by_session"].items()], key=lambda h: h["date"])
        trend = hist[-1]["accuracy"] - hist[-2]["accuracy"] if len(hist) >= 2 else None
        out_learners.append({"key": L["key"], "nickname": L["nickname"], "learner_code": L["learner_code"], "linked": L["linked"],
                             "sessions_attended": len(L["sessions"]), "questions_played": played, "correct": L["correct"],
                             "incorrect": L["incorrect"], "unanswered": L["unanswered"], "accuracy": acc, "total_coins": L["total_coins"],
                             "status": _status(acc), "trend": trend, "topics": tl, "history": hist,
                             "strongest": ranked[-1]["label"] if ranked else None, "weakest": ranked[0]["label"] if len(ranked) > 1 else None,
                             "recommendations": _recs(tl)})
    order = {"Needs support": 0, "Monitor": 1, "On track": 2, "No data": 3}
    out_learners.sort(key=lambda l: (order[l["status"]], l["accuracy"] if l["accuracy"] is not None else 999, l["nickname"].lower()))

    group_topics = sorted([{"topic": t, "label": t, "accuracy": _pct(c, n), "attempted": n} for t, (c, n) in topics.items()],
                          key=lambda t: -(t["accuracy"] or 0))
    total_c = sum(c for c, _ in topics.values())
    total_n = sum(n for _, n in topics.values())
    most_missed = []
    for qid, (c, n) in q_stats.items():
        if n >= 3 and qid in qtext:
            most_missed.append({"question_id": qid, "question": qtext[qid]["question"], "topic": qtext[qid]["topic"],
                                "wrong_rate": round(100 * (n - c) / n), "attempts": n})
    most_missed.sort(key=lambda m: (-m["wrong_rate"], -m["attempts"]))

    out_sessions = [{"session_id": s["id"], "finished_at": s["finished_at"], "avg_accuracy": _pct(*sess_acc[s["id"]]),
                     "game_section": s["game_title"], "length": s["length"], "difficulty": s["difficulty"], "participants": s["participants"],
                     "room_code": s["room_code"], "branch_name": s.get("branch_name")} for s in sessions]
    return {
        "overview": {"participants": len(out_learners), "linked_learners": sum(1 for l in out_learners if l["linked"]),
                     "avg_accuracy": _pct(total_c, total_n), "questions_answered": total_n, "sessions_completed": len(sessions),
                     "needs_support": sum(1 for l in out_learners if l["status"] == "Needs support"),
                     "improving": sum(1 for l in out_learners if (l["trend"] or 0) > 0),
                     "strongest_topics": [t["label"] for t in group_topics[:2]],
                     "weakest_topics": [t["label"] for t in group_topics[::-1][:2] if t["accuracy"] is not None and t["accuracy"] < ON_TRACK_FROM]},
        "thresholds": {"support_below": SUPPORT_BELOW, "on_track_from": ON_TRACK_FROM},
        "learners": out_learners, "topics": group_topics, "sessions": out_sessions,
        "group_recommendations": _recs(group_topics), "most_missed": most_missed[:5],
    }


def export_csv(scope, kind, game_id=None, learner=None, branch_id=None):
    buf = io.StringIO()
    w = csv.writer(buf)
    if kind == "learners":
        rep = build(scope, game_id, branch_id)
        w.writerow(["Nickname", "Learner code", "Sessions", "Questions played", "Correct", "Incorrect", "Unanswered",
                    "Learning score %", "Status", "Strongest topic", "Focus next", "Coins (engagement only)"])
        for l in rep["learners"]:
            w.writerow([l["nickname"], l["learner_code"] or "", l["sessions_attended"], l["questions_played"], l["correct"], l["incorrect"],
                        l["unanswered"], l["accuracy"], l["status"], l["strongest"] or "", l["weakest"] or "", l["total_coins"]])
        return buf.getvalue()
    sessions, players, answers = load(scope, game_id, branch_id)
    sess_by = {s["id"]: s for s in sessions}
    pl_by = {p["id"]: p for p in players}
    qmap = {}
    for s in sessions:
        for q in json.loads(s["questions_json"]):
            qmap[(s["id"], q["id"])] = q
    w.writerow(["Date", "Session", "Game", "Nickname", "Learner code", "Question ID", "Topic", "Difficulty", "Question",
                "Answer given", "Correct answer", "Correct (learning score)", "Boost active", "Coins"])
    for a in answers:
        p = pl_by.get(a["player_id"])
        if not p:
            continue
        key = f"LC:{p['learner_code']}" if p["learner_code"] else f"P:{p['id']}"
        if learner and key != learner:
            continue
        s = sess_by[a["session_id"]]
        q = qmap.get((s["id"], a["question_id"]), {})
        opts = q.get("options", [])
        w.writerow([s["finished_at"][:10], s["id"], s["game_title"], p["nickname"], p["learner_code"] or "", a["question_id"], a["topic"],
                    DIFF.get(a["difficulty"], a["difficulty"]), q.get("question", ""),
                    opts[a["choice"]] if 0 <= a["choice"] < len(opts) else "(no answer)",
                    opts[q["correct_index"]] if opts else "", "Yes" if a["correct"] else "No", a["boost"] or "", a["coins"]])
    return buf.getvalue()
