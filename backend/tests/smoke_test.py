"""End-to-end smoke test of the live game over real WebSockets.

Run with the server on :8000:  python tests/smoke_test.py
"""
import asyncio
import json
import sys

import httpx
import websockets

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8000"
WS = BASE.replace("http", "ws", 1)
H = {"X-Requested-With": "employables"}


def check(cond, msg):
    print(("PASS " if cond else "FAIL ") + msg)
    if not cond:
        raise SystemExit(1)


async def main():
    async with httpx.AsyncClient(base_url=BASE, headers=H) as t:
        r = await t.post("/api/auth/login", json={"email": "trainer.leeds@employables.demo", "password": "wrong"})
        check(r.status_code == 401, "wrong password rejected")
        r = await t.post("/api/auth/login", json={"email": "trainer.leeds@employables.demo", "password": "Trainer-Demo-2026"})
        check(r.status_code == 200 and "httponly" in r.headers["set-cookie"].lower(), "trainer login sets httpOnly cookie")
        r = await httpx.AsyncClient(base_url=BASE).post("/api/trainer/rooms", json={}, cookies=t.cookies)
        check(r.status_code == 403, "request without CSRF header blocked")
        r = await t.post("/api/trainer/rooms", json={"game_id": "interview-roulette", "length": 10, "difficulty": "mixed", "timer": 0})
        check(r.status_code == 200, "room created")
        code = r.json()["code"]

        async with httpx.AsyncClient(base_url=BASE, headers=H) as pub:
            toks = []
            for nick in ["QuickThinker", "SkyHigh", "NovaStar"]:
                r = await pub.post(f"/api/rooms/{code}/join", json={"nickname": nick, "learner_code": "TEST-1" if nick == "SkyHigh" else None})
                toks.append(r.json()["token"])
            r = await pub.post(f"/api/rooms/{code}/join", json={"nickname": "skyhigh"})
            check(r.status_code == 400, "duplicate nickname rejected")
            r = await pub.post(f"/api/rooms/{code}/join", json={"nickname": "me@mail.com"})
            check(r.status_code == 400, "email as nickname rejected")

        cookie = "; ".join(f"{k}={v}" for k, v in t.cookies.items())
        tws = await websockets.connect(f"{WS}/ws/rooms/{code}?role=trainer", additional_headers={"Cookie": cookie, "Origin": BASE})
        players = []
        for tok in toks:
            w = await websockets.connect(f"{WS}/ws/rooms/{code}", additional_headers={"Origin": BASE})
            await w.send(json.dumps({"type": "hello", "token": tok}))
            players.append(w)

        cache = {}

        async def latest(w, cond, timeout=3):
            end = asyncio.get_event_loop().time() + timeout
            last = cache.get(id(w))
            if last and cond(last):
                return last
            while True:
                left = end - asyncio.get_event_loop().time()
                if left <= 0:
                    return last
                try:
                    m = json.loads(await asyncio.wait_for(w.recv(), left))
                except asyncio.TimeoutError:
                    return last
                if m.get("type") == "state":
                    last = cache[id(w)] = m
                    if cond(m):
                        return m

        s = await latest(tws, lambda m: m["player_count"] == 3 and sum(p["active"] for p in m["players"]) == 3)
        check(s and s["phase"] == "lobby", "trainer sees 3 connected players in lobby")

        r = await t.post(f"/api/trainer/rooms/{code}/start")
        check(r.status_code == 200 and r.json()["phase"] == "question", "trainer starts game")
        ps = [await latest(w, lambda m: m["phase"] == "question") for w in players]
        check(all(p and p["question"] for p in ps), "all phones received question 1 instantly")
        check(all("correct_index" not in p["question"] for p in ps), "correct answer NOT sent to phones during question")
        for qi in range(10):
            st = await latest(tws, lambda m: m["phase"] == "question" and m["q_index"] == qi)
            ci = st["question"]["correct_index"]
            await players[0].send(json.dumps({"type": "answer", "q_index": qi, "choice": ci}))           # always right
            await players[1].send(json.dumps({"type": "answer", "q_index": qi, "choice": (ci + 1) % 4}))  # always wrong
            # player 2 does not answer
            st = await latest(tws, lambda m: m["q_index"] == qi and m["phase"] == "question" and m["answered_count"] == 2)
            check(st and st["answered_count"] == 2, f"Q{qi + 1}: trainer sees 2 of 3 answered, distribution {st['distribution']}")
            await t.post(f"/api/trainer/rooms/{code}/reveal")
            p0 = await latest(players[0], lambda m: m["phase"] == "reveal" and m["q_index"] == qi)
            if p0["me"]["boost_offer"]:
                await players[0].send(json.dumps({"type": "boost", "kind": "coins"}))
                b = await latest(players[0], lambda m: m["me"]["active_boost"] and m["me"]["active_boost"]["q_index"] == qi + 1)
                check(b["me"]["active_boost"]["kind"] == "coins", f"Q{qi + 1}: Momentum boost chosen (Coin Boost)")
            await t.post(f"/api/trainer/rooms/{code}/next")

        fin = await latest(players[0], lambda m: m["phase"] == "finished")
        check(fin and fin["phase"] == "finished", "game finished on phones")
        check(fin["leaderboard"][0]["nickname"] == "QuickThinker", f"leaderboard winner correct ({fin['leaderboard'][0]})")
        async with httpx.AsyncClient(base_url=BASE) as pub:
            r = await pub.get(f"/api/rooms/{code}/my-results", headers={"X-Player-Token": toks[1]})
            res = r.json()
            check(res["correct"] == 0 and res["incorrect"] == 10 and len(res["review"]) == 10, "private results for wrong-answer player")
            r = await pub.get(f"/api/rooms/{code}/my-results", headers={"X-Player-Token": toks[0]})
            res0 = r.json()
            check(res0["accuracy"] == 100 and res0["coins"] == 2050, f"perfect player: accuracy 100%, coins {res0['coins']} (expected 2050 incl. 3 Coin Boosts)")
        r = await t.get(f"/api/trainer/rooms/{code}/results")
        check(r.status_code == 200 and len(r.json()["participants"]) == 3, "session saved to database")
        r = await t.get("/api/trainer/reports")
        rep = r.json()
        check(rep["overview"]["sessions_completed"] >= 5, f"reports include new session ({rep['overview']})")
        check(all(s.get("branch_name") in (None, "Leeds") for s in rep["sessions"]), "Leeds trainer only sees Leeds sessions")

        # account sharing safeguard
        async with httpx.AsyncClient(base_url=BASE, headers=H) as other:
            await other.post("/api/auth/login", json={"email": "trainer.leeds@employables.demo", "password": "Trainer-Demo-2026"})
        r = await t.get("/api/auth/me")
        check(r.status_code == 401 and "another device" in r.json()["detail"], "first device signed out when account used elsewhere")

        # suspended licence
        async with httpx.AsyncClient(base_url=BASE, headers=H) as b:
            await b.post("/api/auth/login", json={"email": "trainer.bradford@employables.demo", "password": "Trainer-Demo-2026"})
            r = await b.post("/api/trainer/rooms", json={"game_id": "interview-roulette", "length": 10, "difficulty": "mixed", "timer": 20})
            check(r.status_code == 403 and "suspended" in r.json()["detail"], "suspended branch cannot host")
        for w in players + [tws]:
            await w.close()
    print("ALL SMOKE TESTS PASSED")


asyncio.run(main())
