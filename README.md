# The Employables – Interview Roulette live demo

A working demo built on the client's prototype design, rebuilt to be truly live.

**Live demo:** https://interview-roulette-production.up.railway.app (hosted on Railway, EU region). Demo data resets whenever the service restarts.

## What it shows
- **Real multiplayer**: phones and the trainer console update instantly over WebSockets (the prototype polled every 900 ms).
- **Server-side game clock**: timed questions close, reveal and advance on the server; they close early once everyone has answered.
- **Same game rules as the prototype**: coins, speed bonus, streaks, Momentum Boosts (Hint, Second Chance, Streak Shield, Coin Boost). The learning score counts first answers only.
- **Cheat-resistant**: correct answers are never sent to phones until the reveal.
- **Secure trainer logins**: httpOnly cookie sessions, hashed passwords, lockout after 5 failed attempts, and one active sign-in per trainer (account-sharing safeguard).
- **Branch licences**: a suspended or expired branch can't host games; trainers only see their own branch's reports.
- **Reports**: learning score by topic, learner progress via learner codes, CSV export.
- **Demo helpers**: "Add 10 simulated players" in the console, and one-click demo accounts on the sign-in page.

## Demo accounts
| Role | Email | Password |
|---|---|---|
| Admin | admin@employables.demo | Admin-Demo-2026 |
| Trainer – Leeds | trainer.leeds@employables.demo | Trainer-Demo-2026 |
| Trainer – Manchester | trainer.manchester@employables.demo | Trainer-Demo-2026 |
| Trainer – suspended branch | trainer.bradford@employables.demo | Trainer-Demo-2026 |

The Interview Roulette questions are sample questions written for this demo. The client's real question bank imports through the same CSV format (`/api/admin/questions/import`).

## Run locally
```bash
cd frontend && npm install && npm run build
cd ../backend && python3 -m venv .venv && .venv/bin/pip install fastapi "uvicorn[standard]" websockets httpx
.venv/bin/uvicorn main:app --host 0.0.0.0 --port 8000
```
Open http://localhost:8000. Phones on the same Wi-Fi can join using the computer's IP address.

## Tests
- `backend/tests/smoke_test.py`: full game over real WebSockets (scoring, hidden answers, licences, account-sharing).
- `backend/tests/ui_walkthrough.js`: plays a full game in real browsers (1 trainer, 3 phones and 10 simulated players) and saves screenshots to `docs/screenshots`.
- `backend/tests/load_test.py`: several rooms of 30 phones playing timed games at once. Last run: 10 rooms × 30 phones (300 players), all games completed with no errors; each question reached every phone in a room within 4 ms of the first; answers confirmed in a median of 32 ms; about 5% of one CPU core and 134 MB of memory.
