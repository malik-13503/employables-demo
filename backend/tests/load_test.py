"""Load test: several live rooms at once, each with a full class of phones on real WebSockets.

Every room plays a 10-question game with a 30-second timer, which the server runs on its own: each question
closes as soon as everyone has answered, then the answer and scores show and the next question follows.
Each simulated phone answers 0.5-4 s after a question arrives and takes Extra points / Keep your run when offered.

Run with the server on :8000:  python tests/load_test.py [baseUrl] [rooms] [players_per_room]
"""
import asyncio
import json
import os
import random
import statistics
import sys
import time

import httpx
import websockets

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8000"
ROOMS = int(sys.argv[2]) if len(sys.argv) > 2 else 10
PLAYERS = int(sys.argv[3]) if len(sys.argv) > 3 else 30
WS = BASE.replace("http", "ws", 1)
H = {"X-Requested-With": "employables"}

arrivals = {}      # (room, q_index) -> list of monotonic times each phone received the question
acks = []          # seconds from sending an answer to seeing it locked in
errors = []
finished = set()


def pct(xs, p):
    xs = sorted(xs)
    return xs[min(len(xs) - 1, int(round(p / 100 * (len(xs) - 1))))] if xs else float("nan")


async def phone(code, token, ri):
    try:
        async with websockets.connect(f"{WS}/ws/rooms/{code}", additional_headers={"Origin": BASE}, max_size=2**20) as w:
            await w.send(json.dumps({"type": "hello", "token": token}))
            seen_q, sent_at, answered = -1, None, set()
            pending = None
            while True:
                m = json.loads(await asyncio.wait_for(w.recv(), 120))
                if m.get("type") != "state":
                    continue
                qi = m.get("q_index", -1)
                if m["phase"] == "question" and qi != seen_q:
                    seen_q = qi
                    arrivals.setdefault((ri, qi), []).append(time.monotonic())

                    async def answer(q=qi):
                        await asyncio.sleep(random.uniform(0.5, 4.0))
                        nonlocal sent_at
                        sent_at = (q, time.monotonic())
                        await w.send(json.dumps({"type": "answer", "q_index": q, "choice": random.randrange(4)}))
                    pending = asyncio.create_task(answer())
                if sent_at and sent_at[0] == qi and qi not in answered and m.get("my_answer"):
                    answered.add(qi)
                    acks.append(time.monotonic() - sent_at[1])
                if m["phase"] in ("reveal", "leaderboard") and m["me"].get("boost_offer"):
                    await w.send(json.dumps({"type": "boost", "kind": random.choice(["coins", "shield"])}))
                if m["phase"] == "finished":
                    finished.add((ri, token))
                    if pending:
                        pending.cancel()
                    return
    except Exception as e:  # noqa: BLE001
        errors.append(f"room {ri}: {type(e).__name__}: {e}")


def server_usage():
    """CPU seconds and RSS of a local uvicorn process, if we can see it."""
    for pid in os.listdir("/proc"):
        if not pid.isdigit():
            continue
        try:
            cmd = open(f"/proc/{pid}/cmdline").read()
            if "uvicorn" in cmd and "main:app" in cmd:
                stat = open(f"/proc/{pid}/stat").read().split()
                rss = int(open(f"/proc/{pid}/statm").read().split()[1]) * os.sysconf("SC_PAGE_SIZE")
                return (int(stat[13]) + int(stat[14])) / os.sysconf("SC_CLK_TCK"), rss / 2**20
        except OSError:
            continue
    return None


async def main():
    print(f"Load test: {ROOMS} rooms x {PLAYERS} players = {ROOMS * PLAYERS} phones against {BASE}")
    before = server_usage()
    async with httpx.AsyncClient(base_url=BASE, headers=H, timeout=30) as t:
        rooms = []  # (code, host headers)
        for ri in range(ROOMS):
            # each room is a different venue, i.e. a different public IP
            ip = {"X-Forwarded-For": f"203.0.113.{ri + 1}"}
            r = await t.post("/api/rooms", json={"length": 10, "difficulty": "mixed", "timer": 30}, headers=ip)
            assert r.status_code == 200, r.text
            rooms.append((r.json()["code"], {"X-Host-Token": r.json()["host_token"], **ip}))
        codes = [c for c, _ in rooms]

        t0 = time.monotonic()
        tasks = []
        for ri, (code, hh) in enumerate(rooms):
            hdr = {"X-Forwarded-For": hh["X-Forwarded-For"]}
            joins = await asyncio.gather(*[t.post(f"/api/rooms/{code}/join", json={"nickname": f"P{ri}x{i:02d}"}, headers=hdr) for i in range(PLAYERS)])
            for j in joins:
                assert j.status_code == 200, j.text
                tasks.append(asyncio.create_task(phone(code, j.json()["token"], ri)))
        join_s = time.monotonic() - t0

        # wait until every phone is connected
        for _ in range(100):
            st = [(await t.get(f"/api/host/rooms/{c}/state", headers=hh)).json() for c, hh in rooms]
            if all(sum(p["active"] for p in s["players"]) == PLAYERS for s in st):
                break
            await asyncio.sleep(0.2)
        connected = sum(sum(p["active"] for p in s["players"]) for s in st)
        print(f"Joined and connected: {connected}/{ROOMS * PLAYERS} phones in {time.monotonic() - t0:.1f}s (joins {join_s:.1f}s)")

        g0 = time.monotonic()
        await asyncio.gather(*[t.post(f"/api/host/rooms/{c}/start", headers=hh) for c, hh in rooms])
        await asyncio.wait_for(asyncio.gather(*tasks), 900)
        game_s = time.monotonic() - g0

        saved = []
        for c, hh in rooms:
            r = await t.get(f"/api/host/rooms/{c}/results", headers=hh)
            saved.append(r.status_code == 200 and len(r.json()["players"]) == PLAYERS and r.json()["questions_played"] == 10)
    after = server_usage()

    spreads = [(max(v) - min(v)) * 1000 for v in arrivals.values() if len(v) == PLAYERS]
    print(f"All {ROOMS} games finished in {game_s:.0f}s; phones that reached the results screen: {len(finished)}/{ROOMS * PLAYERS}")
    print(f"Question delivery spread (first to last phone in a room), {len(spreads)} questions: "
          f"median {statistics.median(spreads):.0f} ms, p95 {pct(spreads, 95):.0f} ms, max {max(spreads):.0f} ms")
    ack_ms = [a * 1000 for a in acks]
    print(f"Answer locked-in confirmation, {len(ack_ms)} answers: median {statistics.median(ack_ms):.0f} ms, "
          f"p95 {pct(ack_ms, 95):.0f} ms, max {max(ack_ms):.0f} ms")
    print(f"Results with all {PLAYERS} players and 10 questions: {sum(saved)}/{ROOMS} rooms")
    if before and after:
        print(f"Server process: {after[0] - before[0]:.1f} CPU-seconds over {game_s:.0f}s "
              f"(~{100 * (after[0] - before[0]) / game_s:.0f}% of one core), memory {after[1]:.0f} MB")
    print("Errors:", "none" if not errors else "\n" + "\n".join(errors[:20]))
    ok = not errors and len(finished) == ROOMS * PLAYERS and all(saved)
    print("LOAD TEST PASSED" if ok else "LOAD TEST FAILED")
    sys.exit(0 if ok else 1)


asyncio.run(main())
