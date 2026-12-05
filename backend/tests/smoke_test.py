"""End-to-end smoke test of the live game over real WebSockets.

Run with the server on :8000:  python tests/smoke_test.py [baseUrl]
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


class Client:
    """Keeps the latest state pushed to one WebSocket."""

    def __init__(self, ws):
        self.ws, self.last = ws, None

    async def wait(self, cond, timeout=4):
        if self.last and cond(self.last):
            return self.last
        end = asyncio.get_event_loop().time() + timeout
        while True:
            left = end - asyncio.get_event_loop().time()
            if left <= 0:
                return self.last
            try:
                m = json.loads(await asyncio.wait_for(self.ws.recv(), left))
            except asyncio.TimeoutError:
                return self.last
            if m.get("type") == "state":
                self.last = m
                if cond(m):
                    return m


async def connect(code, hello):
    w = await websockets.connect(f"{WS}/ws/rooms/{code}", additional_headers={"Origin": BASE})
    await w.send(json.dumps(hello))
    return Client(w)


async def main():
    async with httpx.AsyncClient(base_url=BASE, headers=H) as c:
        r = await httpx.AsyncClient(base_url=BASE).post("/api/rooms", json={})
        check(r.status_code == 403, "request without the site header is blocked")
        r = await c.post("/api/rooms", json={"length": 10, "difficulty": "mixed", "timer": 7})
        check(r.status_code == 400, "invalid settings rejected")
        r = await c.post("/api/rooms", json={"length": 10, "difficulty": "mixed", "timer": 0})
        check(r.status_code == 200 and r.json()["host_token"], "host creates a game without an account")
        code, host_token = r.json()["code"], r.json()["host_token"]
        HH = {**H, "X-Host-Token": host_token}

        r = await c.post(f"/api/host/rooms/{code}/start", headers={**H, "X-Host-Token": "nope"})
        check(r.status_code == 403, "host controls refuse a wrong host token")

        toks = []
        for nick in ["Margaret B", "Winston", "Jean"]:
            r = await c.post(f"/api/rooms/{code}/join", json={"nickname": nick})
            toks.append(r.json()["token"])
        r = await c.post(f"/api/rooms/{code}/join", json={"nickname": "winston"})
        check(r.status_code == 400 and "already called" in r.json()["detail"], f"duplicate name gets a helpful message: {r.json()['detail']}")
        r = await c.post(f"/api/rooms/{code}/join", json={"nickname": "me@mail.com"})
        check(r.status_code == 400, "email address as a name rejected")
        r = await c.get("/api/rooms/NOPE99")
        check(r.status_code == 404 and "check the code" in r.json()["detail"], "unknown code explained in plain words")

        bad = await websockets.connect(f"{WS}/ws/rooms/{code}", additional_headers={"Origin": BASE})
        await bad.send(json.dumps({"host_token": "wrong"}))
        try:
            await asyncio.wait_for(bad.recv(), 3)
            await asyncio.wait_for(bad.recv(), 3)
        except websockets.ConnectionClosed as e:
            check(e.rcvd.code == 4403, "host screen refuses a wrong host token")

        host = await connect(code, {"type": "hello", "host_token": host_token})
        players = [await connect(code, {"type": "hello", "token": t}) for t in toks]

        s = await host.wait(lambda m: m["player_count"] == 3 and sum(p["active"] for p in m["players"]) == 3)
        check(s and s["phase"] == "lobby", "host sees 3 connected players in the lobby")

        r = await c.post(f"/api/host/rooms/{code}/start", headers=HH)
        check(r.status_code == 200 and r.json()["phase"] == "question", "host starts the game")
        ps = [await p.wait(lambda m: m["phase"] == "question") for p in players]
        check(all(p and p["question"] for p in ps), "every phone receives question 1 straight away")
        check(all("correct_index" not in p["question"] for p in ps), "correct answer is NOT sent to phones before the reveal")
        first_round = []
        for qi in range(10):
            st = await host.wait(lambda m: m["phase"] == "question" and m["q_index"] == qi)
            first_round.append(st["question"]["id"])
            ci = st["question"]["correct_index"]
            await players[0].ws.send(json.dumps({"type": "answer", "q_index": qi, "choice": ci}))            # always right
            await players[1].ws.send(json.dumps({"type": "answer", "q_index": qi, "choice": (ci + 1) % 4}))   # always wrong
            st = await host.wait(lambda m: m["q_index"] == qi and m["phase"] == "question" and m["answered_count"] == 2)
            check(st and st["answered_count"] == 2, f"Q{qi + 1}: host sees 2 of 3 answered, split {st['distribution']}")
            await c.post(f"/api/host/rooms/{code}/reveal", headers=HH)
            p0 = await players[0].wait(lambda m: m["phase"] == "reveal" and m["q_index"] == qi)
            check(p0["question"]["correct_index"] == ci and p0["question"]["explanation"], f"Q{qi + 1}: reveal shows the answer and explanation")
            if p0["me"]["boost_offer"]:
                await players[0].ws.send(json.dumps({"type": "boost", "kind": "coins"}))
                b = await players[0].wait(lambda m: m["me"]["active_boost"] and m["me"]["active_boost"]["q_index"] == qi + 1)
                check(b["me"]["active_boost"]["kind"] == "coins", f"Q{qi + 1}: 3 in a row earns a reward (100 extra points chosen)")
            await c.post(f"/api/host/rooms/{code}/next", headers=HH)

        fin = await players[0].wait(lambda m: m["phase"] == "finished")
        check(fin and fin["phase"] == "finished", "game finishes on every phone")
        check(fin["leaderboard"][0]["nickname"] == "Margaret B", f"winner correct ({fin['leaderboard'][0]})")
        r = await c.get(f"/api/rooms/{code}/my-results", headers={"X-Player-Token": toks[1]})
        res = r.json()
        check(res["correct"] == 0 and res["incorrect"] == 10 and len(res["review"]) == 10, "private results list every question to look again at")
        r = await c.get(f"/api/rooms/{code}/my-results", headers={"X-Player-Token": toks[0]})
        res0 = r.json()
        check(res0["accuracy"] == 100 and res0["coins"] == 2050, f"perfect player: 100%, {res0['coins']} points (expected 2050 incl. 3 rewards)")
        r = await c.get(f"/api/host/rooms/{code}/results", headers=HH)
        rows = r.json()["players"]
        check(r.status_code == 200 and [x["correct"] for x in rows] == [10, 0, 0], "host results table: correct answers per player")

        # Play again: same players, fresh scores, new questions, nobody rejoins
        r = await c.post(f"/api/host/rooms/{code}/again", headers=HH)
        check(r.status_code == 200 and r.json()["phase"] == "lobby" and r.json()["round"] == 2, "Play again returns everyone to the lobby")
        lob = await players[0].wait(lambda m: m["phase"] == "lobby" and m["round"] == 2)
        check(lob and lob["me"]["coins"] == 0 and lob["player_count"] == 3, "phones move to round 2 by themselves with scores reset")
        await c.post(f"/api/host/rooms/{code}/start", headers=HH)
        seen = set()
        for qi in range(10):
            st = await host.wait(lambda m: m["phase"] == "question" and m["q_index"] == qi)
            seen.add(st["question"]["id"])
            await c.post(f"/api/host/rooms/{code}/reveal", headers=HH)
            await host.wait(lambda m: m["phase"] == "reveal" and m["q_index"] == qi)
            await c.post(f"/api/host/rooms/{code}/next", headers=HH)
        check(not seen & set(first_round), "round 2 uses completely different questions")

        # Timed game closes early once everyone has answered
        r = await c.post("/api/rooms", json={"length": 10, "difficulty": "foundation", "timer": 30})
        code2, ht2 = r.json()["code"], r.json()["host_token"]
        t2 = (await c.post(f"/api/rooms/{code2}/join", json={"nickname": "Helen"})).json()["token"]
        p = await connect(code2, {"type": "hello", "token": t2})
        await c.post(f"/api/host/rooms/{code2}/start", headers={**H, "X-Host-Token": ht2})
        q = await p.wait(lambda m: m["phase"] == "question")
        check(q["duration_ms"] == 30000, "timed game gives 30 seconds per question")
        await p.ws.send(json.dumps({"type": "answer", "q_index": 0, "choice": 0}))
        rv = await p.wait(lambda m: m["phase"] == "reveal", timeout=3)
        check(rv and rv["phase"] == "reveal" and rv["duration_ms"] == 10000, "everyone answered: reveal straight away, shown for 10 seconds")

        for w in players + [host, p]:
            await w.ws.close()
    print("ALL SMOKE TESTS PASSED")


asyncio.run(main())
