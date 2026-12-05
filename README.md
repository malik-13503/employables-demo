# The Employables – Interview Roulette (live game demo)

A live, multiplayer interview-practice quiz built for players aged 50 and over.

**Live demo:** https://interview-roulette-production.up.railway.app (Railway, EU region)

## How it works
1. **Host a game** on a laptop connected to a big screen or projector. No account is needed.
2. Players **join on their phones** by scanning the QR code or typing the short game code.
3. Everyone answers on their phone. The host shows the right answer and *why*, then moves on when the group is ready.
4. **Practise on your own** is also available: 10 questions, no timer.

## Made for players aged 50+
- Large, high-contrast text in the Atkinson Hyperlegible font, plus a **Text size** button with three sizes.
- **Read aloud** on every question and explanation.
- **Tap, then confirm** answers, so a slip of the finger doesn't count. You can change your mind before confirming.
- Each answer has a colour, a shape and a letter, so nobody relies on colour alone.
- **No time limit** by default: the host moves on when everyone is ready. Optional 60, 45 or 30 second timers.
- Plain language ("points", "Second try", "Keep your run"), friendly results and a review of missed questions.
- The host screen fits a projector without scrolling (checked at 720p, 900p and 1080p). It can be driven with a presentation clicker or the keyboard (Space or → to move on, P to pause, F for full screen).
- Phones reconnect by themselves, and a player's place is kept.
- Sample questions written for job seekers over 50: confidence, talking about experience, age-related questions, your rights, video interviews, offers and pay.

## Game rules (from the client's prototype)
100 points per right answer, plus a speed bonus (timed games) and a streak bonus. 3 right in a row earns a bonus reward: Hint, Second try, Keep your run or Extra points. Correct answers are never sent to phones before the reveal.

## Run locally
```bash
cd frontend && npm install && npm run build
cd ../backend && python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
.venv/bin/uvicorn main:app --host 0.0.0.0 --port 8000
```
Open http://localhost:8000. Phones on the same Wi-Fi can join using the computer's IP address.

## Tests
- `backend/tests/smoke_test.py`: a full game over real WebSockets (scoring, hidden answers, rewards, host-only controls, Play again, timers).
- `backend/tests/ui_walkthrough.js`: plays a full game in real browsers (a host screen, 3 phones including extra-large text, and 10 demo players) and saves screenshots to `docs/screenshots`.
- `backend/tests/projector_check.js`: shows every question in the bank on the host screen at 1280×720, 1440×900 and 1920×1080 and fails if anything would need scrolling.
- `backend/tests/load_test.py`: last run had 10 rooms × 30 phones (300 players) with no errors; every phone in a room got each question within 6 ms of the first, answers were confirmed in a median of 32 ms, and the server used about 3% of one CPU core and 81 MB of memory.
