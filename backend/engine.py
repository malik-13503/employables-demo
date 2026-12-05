"""Live room engine.

Every room lives on the server. Phones and the trainer console hold a WebSocket open and the server
pushes each person their own view of the game the moment anything changes (no polling).

Game rules follow the prototype exactly:
  * correct answer: 100 coins (+ up to 50 speed bonus when timed)
  * streak bonus: +25 for each extra correct answer in a row (max +100)
  * 3 correct in a row fills Momentum -> choose Hint / Second Chance / Streak Shield / Coin Boost for the next question
  * learning score = FIRST answer only. Boosts change coins and chances, never learning scores.
Correct answers are never sent to phones until the trainer (or timer) reveals them.
"""
import asyncio
import json
import random
import secrets
import time
import uuid

import db

REVEAL_MS = 5000
LEADERBOARD_MS = 4000
MAX_PLAYERS = 40
CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"  # no 0/O, 1/I/L
BOOST_LABEL = {"hint": "Hint", "second_chance": "2nd chance", "shield": "Shield", "coins": "+100"}
BOT_NAMES = ["Sam", "Priya", "Jordan", "Megan", "Tyrone", "Aisha", "Callum", "Zara", "Kofi", "Ellie", "Ravi", "Niamh",
             "Dev", "Chloe", "Marcus", "Hana", "Liam", "Sofia", "Owen", "Amara", "Finn", "Leah", "Theo", "Maya", "Jamal",
             "Erin", "Yusuf", "Grace", "Ollie", "Ines", "Kai", "Ruby", "Arjun", "Isla", "Noah", "Freya", "Ezra", "Lola"]
BOT_ACCURACY = {"foundation": 0.82, "intermediate": 0.66, "advanced": 0.52}

rooms: dict[str, "Room"] = {}


def mono_ms():
    return time.monotonic() * 1000


class Conn:
    """One open WebSocket. Only the latest state is kept, so slow phones never build a backlog."""

    def __init__(self, ws, role, player_id=None):
        self.ws, self.role, self.player_id = ws, role, player_id
        self.pending_state = None
        self.outbox = []
        self.event = asyncio.Event()
        self.msg_times = []

    def push_state(self, text):
        self.pending_state = text
        self.event.set()

    def send(self, obj):
        self.outbox.append(json.dumps(obj))
        self.event.set()

    async def writer(self):
        while True:
            await self.event.wait()
            self.event.clear()
            while self.outbox:
                await self.ws.send_text(self.outbox.pop(0))
            if self.pending_state is not None:
                text, self.pending_state = self.pending_state, None
                await self.ws.send_text(text)

    def flood(self):
        now = time.time()
        self.msg_times = [t for t in self.msg_times if now - t < 10] + [now]
        return len(self.msg_times) > 60


class Player:
    def __init__(self, nickname, learner_code=None, sim=False):
        self.id = uuid.uuid4().hex[:12]
        self.token = secrets.token_urlsafe(24)
        self.nickname = nickname
        self.learner_code = learner_code
        self.sim = sim
        self.coins = 0
        self.streak = 0
        self.momentum = 0
        self.active_boost = None  # {"kind", "q_index", "hidden"}
        self.boost_offer = False
        self.answers = {}  # q_index -> answer dict
        self.conns = 0
        self.joined = time.time()
        self.skill = random.uniform(-0.12, 0.12)
        self.bot_plan = None  # (elapsed_ms, choice)
        self.bot_boost_at = None


class Room:
    def __init__(self, code, game, questions, length, difficulty, timer, trainer, branch_id):
        self.code = code
        self.game_id, self.game_title = game["id"], game["title"]
        self.trainer_id, self.trainer_name = trainer["id"], trainer["name"]
        self.branch_id = branch_id
        self.length, self.difficulty, self.timer = length, difficulty, timer
        self.questions = questions
        self.phase = "lobby"
        self.q_index = -1
        self.paused = False
        self.elapsed = 0.0
        self.duration = None
        self.played = 0
        self.players: dict[str, Player] = {}
        self.by_token: dict[str, Player] = {}
        self.conns: set[Conn] = set()
        self.created_at = time.time()
        self.started_at = None
        self.finished_at = None
        self.session_id = None
        self.last_activity = time.time()
        self._bcast_scheduled = False
        self._ticker = asyncio.get_running_loop().create_task(self._tick())

    # ------------------------------------------------------------------ helpers
    @property
    def q(self):
        return self.questions[self.q_index] if 0 <= self.q_index < len(self.questions) else None

    def touch(self):
        self.last_activity = time.time()

    def remaining_ms(self):
        return None if self.duration is None else max(0, int(self.duration - self.elapsed))

    def answered_count(self):
        if self.phase not in ("question", "reveal", "leaderboard"):
            return 0
        return sum(1 for p in self.players.values() if (a := p.answers.get(self.q_index)) and not a.get("retry_pending"))

    def leaderboard(self, me_id=None):
        ps = sorted(self.players.values(), key=lambda p: (-p.coins, p.joined))
        rows = []
        for i, p in enumerate(ps):
            rank = i + 1 if i == 0 or p.coins != ps[i - 1].coins else rows[-1]["rank"]
            rows.append({"rank": rank, "nickname": p.nickname, "coins": p.coins, "streak": p.streak, "is_me": p.id == me_id})
        return rows

    def boost_for(self, p, qi):
        b = p.active_boost
        return b if b and b["q_index"] == qi else None

    # ------------------------------------------------------------------ players
    def add_player(self, nickname, learner_code=None, sim=False):
        nick = " ".join(nickname.split())[:16]
        if len(nick) < 2:
            raise ValueError("Please choose a nickname of at least 2 characters.")
        if "@" in nick or sum(ch.isdigit() for ch in nick) >= 7:
            raise ValueError("Please use a nickname, not an email address or phone number.")
        if self.phase == "finished":
            raise ValueError("This game has finished. Ask your trainer for a new room code.")
        if len(self.players) >= MAX_PLAYERS:
            raise ValueError(f"This room is full ({MAX_PLAYERS} players).")
        if any(p.nickname.lower() == nick.lower() for p in self.players.values()):
            raise ValueError("That nickname is already taken in this room – try another.")
        p = Player(nick, (learner_code or "").strip().upper()[:20] or None, sim)
        self.players[p.id] = p
        self.by_token[p.token] = p
        if sim and self.phase == "question":
            self._plan_bot(p)
        self.touch()
        self.schedule_broadcast()
        return p

    def add_bots(self, n):
        used = {p.nickname.lower() for p in self.players.values()}
        names = [b for b in BOT_NAMES if f"{b} (sim)".lower() not in used]
        random.shuffle(names)
        added = 0
        for name in names[:n]:
            if len(self.players) >= MAX_PLAYERS:
                break
            self.add_player(f"{name} (sim)"[:16], sim=True)
            added += 1
        return added

    # ------------------------------------------------------------------ flow
    def start(self):
        if self.phase != "lobby":
            raise ValueError("The game has already started.")
        if not self.players:
            raise ValueError("Wait for at least one participant to join.")
        self.started_at = db.now_iso()
        self._open(0)

    def _open(self, i):
        self.q_index = i
        self.phase = "question"
        self.elapsed = 0.0
        self.duration = self.timer * 1000 if self.timer else None
        for p in self.players.values():
            p.boost_offer = False
            p.bot_boost_at = None
            if p.active_boost and p.active_boost["q_index"] < i:
                p.active_boost = None
            if p.sim:
                self._plan_bot(p)
        self.touch()
        self.schedule_broadcast()

    def answer(self, p: Player, qi: int, choice: int):
        if self.phase != "question" or qi != self.q_index:
            return "This question has closed."
        if self.paused:
            return "The game is paused – your trainer will resume shortly."
        q = self.q
        if not isinstance(choice, int) or not 0 <= choice < len(q["options"]):
            return "That isn't a valid answer."
        boost = self.boost_for(p, qi)
        if boost and boost["kind"] == "hint" and choice == boost["hidden"]:
            return "That option was removed by your Hint."
        a = p.answers.get(qi)
        if a is None:
            a = {"choice": choice, "final": choice, "ms": self.elapsed, "retry_pending": False, "retry_choice": None}
            if choice != q["correct_index"] and boost and boost["kind"] == "second_chance":
                a["retry_pending"] = True
            p.answers[qi] = a
        elif a["retry_pending"]:
            if choice == a["choice"]:
                return "Pick a different answer for your Second Chance."
            a.update(retry_pending=False, retry_choice=choice, final=choice, ms=self.elapsed)
        else:
            return "Your answer is already locked in."
        self.touch()
        if self.timer and self.answered_count() == len(self.players):
            self.reveal()  # everyone has answered: no need to wait for the clock
        else:
            self.schedule_broadcast()
        return None

    def choose_boost(self, p: Player, kind: str):
        if kind not in BOOST_LABEL:
            return "Unknown boost."
        if not p.boost_offer or self.phase not in ("reveal", "leaderboard") or self.q_index >= len(self.questions) - 1:
            return "That boost has expired."
        nq = self.questions[self.q_index + 1]
        hidden = None
        if kind == "hint":
            hidden = random.choice([i for i in range(len(nq["options"])) if i != nq["correct_index"]])
        p.active_boost = {"kind": kind, "q_index": self.q_index + 1, "hidden": hidden}
        p.boost_offer = False
        self.touch()
        self.schedule_broadcast()
        return None

    def reveal(self):
        if self.phase != "question":
            raise ValueError("There is no open question to reveal.")
        qi, q = self.q_index, self.q
        last = qi >= len(self.questions) - 1
        for p in self.players.values():
            a = p.answers.get(qi)
            boost = self.boost_for(p, qi)
            if a:
                a["retry_pending"] = False
                a["correct"] = a["choice"] == q["correct_index"]          # learning score: first answer only
                a["game_correct"] = a["final"] == q["correct_index"]      # coins: final answer
                a["boost"] = boost["kind"] if boost else None
            if a and a["game_correct"]:
                if a["correct"]:
                    p.streak += 1
                    p.momentum += 1
                speed = round(50 * max(0.0, self.duration - a["ms"]) / self.duration) if self.duration else 0
                streak_bonus = min(100, 25 * max(0, p.streak - 1))
                boost_bonus = 100 if boost and boost["kind"] == "coins" else 0
                a["coins"] = 100 + speed + streak_bonus + boost_bonus
                a["breakdown"] = {"speed": speed, "streak": streak_bonus, "boost": boost_bonus}
                p.coins += a["coins"]
            else:
                if a:
                    a["coins"] = 0
                if boost and boost["kind"] == "shield":
                    if a:
                        a["shielded"] = True
                else:
                    p.streak = 0
                    p.momentum = 0
            if p.momentum >= 3:
                p.momentum = 0
                p.boost_offer = not last
                if p.sim and p.boost_offer:
                    p.bot_boost_at = random.uniform(1200, 3500)
        self.played = qi + 1
        self.phase = "reveal"
        self.elapsed = 0.0
        self.duration = REVEAL_MS if self.timer else None
        self.touch()
        self.schedule_broadcast()

    def standings(self):
        if self.phase != "reveal":
            raise ValueError("Standings can be shown after an answer is revealed.")
        self.phase = "leaderboard"
        self.elapsed = 0.0
        self.duration = LEADERBOARD_MS if self.timer else None
        self.schedule_broadcast()

    def next(self):
        if self.phase not in ("reveal", "leaderboard"):
            raise ValueError("Reveal the answer before moving on.")
        if self.q_index >= len(self.questions) - 1:
            self.finish()
        else:
            self._open(self.q_index + 1)

    def pause(self):
        if self.phase in ("lobby", "finished"):
            raise ValueError("Nothing to pause.")
        self.paused = True
        self.schedule_broadcast()

    def resume(self):
        self.paused = False
        self.schedule_broadcast()

    def end(self):
        if self.phase == "finished":
            return
        if self.phase == "question":  # unrevealed question is not counted
            for p in self.players.values():
                p.answers.pop(self.q_index, None)
        self.finish()

    def finish(self):
        self.phase = "finished"
        self.paused = False
        self.duration = None
        self.finished_at = db.now_iso()
        self.touch()
        try:
            self.persist()
        finally:
            self.schedule_broadcast()

    def _advance_timed(self):
        if self.phase == "question":
            self.reveal()
        elif self.phase == "reveal":
            if self.q_index >= len(self.questions) - 1:
                self.finish()
            else:
                self.standings()
        elif self.phase == "leaderboard":
            self._open(self.q_index + 1)

    # ------------------------------------------------------------------ simulated players (demo only)
    def _plan_bot(self, p):
        q = self.q
        if not q:
            return
        acc = min(0.95, max(0.2, BOT_ACCURACY.get(q["difficulty"], 0.65) + p.skill))
        hidden = (self.boost_for(p, self.q_index) or {}).get("hidden")
        if random.random() < acc:
            choice = q["correct_index"]
        else:
            choice = random.choice([i for i in range(len(q["options"])) if i not in (q["correct_index"], hidden)])
        t = random.uniform(1500, max(2500, self.timer * 1000 * 0.85)) if self.timer else random.uniform(2000, 9000)
        p.bot_plan = (t, choice)

    def _run_bots(self):
        if self.phase == "question":
            for p in list(self.players.values()):
                if not p.sim or not p.bot_plan or self.elapsed < p.bot_plan[0]:
                    continue
                a = p.answers.get(self.q_index)
                if a is None:
                    self.answer(p, self.q_index, p.bot_plan[1])
                    a = p.answers.get(self.q_index)
                    if a and a.get("retry_pending"):
                        q = self.q
                        p.bot_plan = (self.elapsed + 1500, q["correct_index"] if random.random() < 0.5 else
                                      random.choice([i for i in range(len(q["options"])) if i not in (a["choice"], q["correct_index"])]))
                        continue
                elif a.get("retry_pending"):
                    self.answer(p, self.q_index, p.bot_plan[1])
                p.bot_plan = None
                if self.phase != "question":
                    return
        elif self.phase in ("reveal", "leaderboard"):
            for p in self.players.values():
                if p.sim and p.boost_offer and p.bot_boost_at is not None and self.elapsed >= p.bot_boost_at:
                    self.choose_boost(p, random.choice(list(BOOST_LABEL)))

    # ------------------------------------------------------------------ server clock
    async def _tick(self):
        last = mono_ms()
        while self.phase != "finished":
            await asyncio.sleep(0.1)
            t = mono_ms()
            dt, last = t - last, t
            if time.time() - self.last_activity > 3 * 3600:
                break
            if self.paused or self.phase == "lobby":
                continue
            self.elapsed += dt
            try:
                self._run_bots()
                if self.phase != "finished" and self.duration is not None and self.elapsed >= self.duration:
                    self._advance_timed()
            except Exception as e:  # never let one room's error stop its clock
                print("room tick error", self.code, repr(e))

    # ------------------------------------------------------------------ views
    def _question_view(self, p=None, full=False):
        q = self.q
        if not q:
            return None
        v = {"id": q["id"], "subtopic": q["topic"], "difficulty": q["difficulty"], "question": q["question"], "options": q["options"]}
        if p:
            b = self.boost_for(p, self.q_index)
            v["hidden_option"] = b["hidden"] if b and b["kind"] == "hint" else None
        if full or self.phase in ("reveal", "leaderboard", "finished"):
            v["correct_index"] = q["correct_index"]
            v["explanation"] = q["explanation"]
        return v

    def _base(self):
        return {"type": "state", "code": self.code, "game_title": self.game_title, "game_id": self.game_id, "phase": self.phase,
                "paused": self.paused, "q_index": self.q_index, "total": len(self.questions), "timer": self.timer,
                "remaining_ms": self.remaining_ms(), "duration_ms": self.duration, "player_count": len(self.players),
                "answered_count": self.answered_count(), "difficulty": self.difficulty, "length": self.length,
                "sent_at": int(time.time() * 1000)}

    def player_view(self, p: Player, lb=None):
        d = self._base()
        lb = lb if lb is not None else self.leaderboard()
        rows = [dict(r, is_me=(r["nickname"] == p.nickname)) for r in lb]
        me_row = next((r for r in rows if r["is_me"]), {"rank": len(rows)})
        b = p.active_boost
        d["me"] = {"nickname": p.nickname, "coins": p.coins, "rank": me_row["rank"], "streak": p.streak, "momentum": p.momentum,
                   "active_boost": {"kind": b["kind"], "q_index": b["q_index"]} if b else None, "boost_offer": p.boost_offer}
        d["leaderboard"] = rows if self.phase != "question" else []
        if self.phase in ("question", "reveal", "leaderboard"):
            d["question"] = self._question_view(p)
            a = p.answers.get(self.q_index)
            if a:
                ma = {"choice": a["choice"], "retry_pending": a["retry_pending"], "retry_choice": a["retry_choice"]}
                if self.phase != "question":
                    ma.update(correct=a.get("correct"), game_correct=a.get("game_correct"), coins=a.get("coins", 0),
                              breakdown=a.get("breakdown"), shielded=a.get("shielded", False))
                d["my_answer"] = ma
            else:
                d["my_answer"] = None
        return d

    def trainer_view(self, lb=None):
        d = self._base()
        lb = lb if lb is not None else self.leaderboard()
        d["leaderboard"] = lb
        d["is_last_question"] = self.q_index >= len(self.questions) - 1
        d["trainer_name"] = self.trainer_name
        d["question"] = self._question_view(full=True)
        dist = [0, 0, 0, 0]
        if self.phase in ("question", "reveal", "leaderboard"):
            for p in self.players.values():
                a = p.answers.get(self.q_index)
                if a and not a.get("retry_pending"):
                    dist[a["final"]] += 1
        d["distribution"] = dist
        players = []
        for p in sorted(self.players.values(), key=lambda x: x.joined):
            b = p.active_boost
            boost = BOOST_LABEL[b["kind"]] if b and b["q_index"] >= self.q_index and self.phase != "finished" else None
            a = p.answers.get(self.q_index)
            players.append({"nickname": p.nickname, "active": p.sim or p.conns > 0, "sim": p.sim,
                            "answered": bool(a and not a.get("retry_pending")), "momentum": p.momentum, "boost": boost})
        d["players"] = players
        return d

    # ------------------------------------------------------------------ push
    def schedule_broadcast(self):
        if self._bcast_scheduled:
            return
        self._bcast_scheduled = True
        asyncio.get_running_loop().call_later(0.03, self._broadcast)

    def _broadcast(self):
        self._bcast_scheduled = False
        lb = self.leaderboard()
        trainer_text = None
        for c in list(self.conns):
            try:
                if c.role == "trainer":
                    trainer_text = trainer_text or json.dumps(self.trainer_view(lb))
                    c.push_state(trainer_text)
                else:
                    p = self.players.get(c.player_id)
                    if p:
                        c.push_state(json.dumps(self.player_view(p, lb)))
            except Exception as e:
                print("broadcast error", repr(e))

    def view_for(self, c: Conn):
        if c.role == "trainer":
            return self.trainer_view()
        return self.player_view(self.players[c.player_id])

    # ------------------------------------------------------------------ results
    def player_results(self, p: Player):
        played = self.played
        rows = self.leaderboard()
        pos = next((r["rank"] for r in rows if r["nickname"] == p.nickname), len(rows))
        correct = incorrect = unanswered = 0
        review = []
        for i in range(played):
            q = self.questions[i]
            a = p.answers.get(i)
            if not a:
                unanswered += 1
            elif a.get("correct"):
                correct += 1
            else:
                incorrect += 1
            if not a or not a.get("correct"):
                review.append({"question": q["question"], "your_answer": q["options"][a["choice"]] if a else None,
                               "correct_answer": q["options"][q["correct_index"]], "explanation": q["explanation"]})
        return {"position": pos, "total_players": len(rows), "coins": p.coins,
                "accuracy": round(100 * correct / played) if played else 0, "answered": correct + incorrect,
                "questions_played": played, "correct": correct, "incorrect": incorrect, "unanswered": unanswered, "review": review}

    def persist(self):
        if self.session_id:
            return
        sid = uuid.uuid4().hex[:12]
        played = self.questions[: self.played]
        with db.tx() as c:
            c.execute("INSERT INTO game_sessions(id,room_code,game_id,game_title,branch_id,trainer_id,length,difficulty,timer,started_at,finished_at,questions_json,participants) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)",
                      (sid, self.code, self.game_id, self.game_title, self.branch_id, self.trainer_id, self.length, self.difficulty, self.timer,
                       self.started_at, self.finished_at, json.dumps(played), len(self.players)))
            for p in self.players.values():
                c.execute("INSERT INTO session_players(id,session_id,nickname,learner_code,coins,sim) VALUES(?,?,?,?,?,?)",
                          (p.id, sid, p.nickname, p.learner_code, p.coins, int(p.sim)))
                for i, q in enumerate(played):
                    a = p.answers.get(i)
                    c.execute("INSERT INTO answers(session_id,player_id,q_index,question_id,topic,difficulty,choice,correct,game_correct,coins,boost,answer_ms) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)",
                              (sid, p.id, i, q["id"], q["topic"], q["difficulty"], a["choice"] if a else -1, int(bool(a and a.get("correct"))),
                               int(bool(a and a.get("game_correct"))), a.get("coins", 0) if a else 0, a.get("boost") if a else None,
                               int(a["ms"]) if a else None))
        self.session_id = sid


def new_code():
    while True:
        code = "".join(secrets.choice(CODE_ALPHABET) for _ in range(6))
        if code not in rooms:
            return code


def pick_questions(game_id, length, difficulty):
    """Random questions for a room. Mixed games use the prototype's split (10: 3/3/4, 20: 7/7/6)."""
    pool = db.q("SELECT * FROM questions WHERE game_id=? AND active=1", game_id)
    for r in pool:
        r["options"] = json.loads(r["options"])
    by = {"foundation": [], "intermediate": [], "advanced": []}
    for r in pool:
        by.setdefault(r["difficulty"], []).append(r)
    for v in by.values():
        random.shuffle(v)
    if difficulty == "mixed":
        plan = {10: (3, 3, 4), 20: (7, 7, 6)}.get(length, (length // 3, length // 3, length - 2 * (length // 3)))
        chosen = []
        for d, n in zip(("foundation", "intermediate", "advanced"), plan):
            chosen += by[d][:n]
    else:
        chosen = by.get(difficulty, [])[:length]
    # top up from the rest of the bank if a level runs short, so a game always starts
    if len(chosen) < length:
        ids = {c["id"] for c in chosen}
        rest = [r for r in pool if r["id"] not in ids]
        random.shuffle(rest)
        chosen += rest[: length - len(chosen)]
    order = {"foundation": 0, "intermediate": 1, "advanced": 2}
    if difficulty == "mixed":
        chosen.sort(key=lambda r: order.get(r["difficulty"], 1))  # warm up, then build
    return [{k: r[k] for k in ("id", "topic", "difficulty", "question", "options", "correct_index", "explanation")} for r in chosen]


async def janitor():
    while True:
        await asyncio.sleep(600)
        now = time.time()
        for code, r in list(rooms.items()):
            idle = now - r.last_activity
            if (r.phase == "finished" and idle > 6 * 3600) or idle > 8 * 3600:
                rooms.pop(code, None)
