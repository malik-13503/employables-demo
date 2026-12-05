// Plays a full live game in real browsers (1 trainer + 3 phones + simulated players) and saves screenshots.
// Usage: node tests/ui_walkthrough.js [baseUrl] [outDir] [scale]
const { chromium, devices } = require("playwright");
const fs = require("fs");

const BASE = process.argv[2] || "http://127.0.0.1:8000";
const OUT = process.argv[3] || "/home/user/employables-demo/docs/screenshots";
const SCALE = Number(process.argv[4] || 1);
fs.mkdirSync(OUT, { recursive: true });
const errors = [];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  // Remote URLs go through the HTTPS proxy when one is configured (local runs connect directly)
  const proxy = process.env.HTTPS_PROXY || process.env.https_proxy;
  const remote = !/^http:\/\/(127\.0\.0\.1|localhost)/.test(BASE);
  const browser = await chromium.launch(remote && proxy ? { proxy: { server: proxy } } : {});
  const watch = (page, who) => {
    page.on("console", (m) => m.type() === "error" && errors.push(`${who}: ${m.text()}`));
    page.on("pageerror", (e) => errors.push(`${who}: ${e.message}`));
  };
  const tctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: SCALE });
  const t = await tctx.newPage();
  watch(t, "trainer");
  const shot = async (page, name, full = false) => { await sleep(450); await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: full }); console.log("shot", name); };

  // Landing
  await t.goto(BASE + "/");
  await shot(t, "01-landing");

  // Trainer sign in with demo account
  await t.goto(BASE + "/trainer/login");
  await t.waitForSelector('[data-testid="demo-accounts"]');
  await shot(t, "02-trainer-login", true);
  await t.click('[data-testid="demo-account-trainer-trainer.leeds"]');
  await t.click('[data-testid="trainer-login-submit-button"]');
  await t.waitForSelector('[data-testid="game-selection-grid"] >> text=Interview Roulette');
  await shot(t, "03-trainer-dashboard", true);

  // Set up Interview Roulette, trainer-controlled (untimed) so the walkthrough is predictable
  await t.click('[data-testid="game-selection-card-2"]');
  await t.click('[data-testid="setup-timer-0"]');
  await shot(t, "04-game-setup", true);
  await t.click('[data-testid="create-room-submit-button"]');
  await t.waitForSelector('[data-testid="trainer-lobby-stage"]');
  const code = (await t.textContent('[data-testid="room-code-display"]')).trim();
  console.log("room", code);
  await shot(t, "05-console-lobby-empty");

  // Three phones join
  const names = ["QuickThinker", "SkyHigh", "NovaStar"];
  const phones = [];
  for (const [i, n] of names.entries()) {
    const ctx = await browser.newContext({ ...devices["iPhone 13"] });
    const p = await ctx.newPage();
    watch(p, n);
    await p.goto(`${BASE}/join/${code}`);
    await p.fill('[data-testid="participant-nickname-input"]', n);
    if (i === 1) await p.fill('[data-testid="participant-learner-code-input"]', "LD-001");
    if (i === 0) await shot(p, "06-phone-join");
    await p.click('[data-testid="participant-join-submit-button"]');
    await p.waitForSelector('[data-testid="player-lobby"]');
    phones.push(p);
  }
  await phones[0].waitForSelector('[data-testid="live-status"][data-status="live"]');
  await shot(phones[0], "07-phone-lobby");

  // Simulated players to fill the room
  await t.click('[data-testid="trainer-add-bots-button"]');
  await t.waitForFunction(() => document.querySelector('[data-testid="participant-count"]')?.textContent.trim() === "13");
  await shot(t, "08-console-lobby-full");

  const correctIndex = async () => (await (await tctx.request.get(`${BASE}/api/trainer/rooms/${code}/state`)).json()).question.correct_index;
  const L = "abcd";

  await t.click('[data-testid="trainer-start-game-button"]');
  for (let qi = 0; qi < 10; qi++) {
    await t.waitForFunction((q) => document.querySelector('[data-testid="trainer-question-progress"]')?.textContent.includes(`Question ${q + 1} of`), qi);
    await phones[0].waitForSelector('[data-testid="answer-options"]');
    const ci = await correctIndex();
    if (qi === 0) await shot(phones[0], "09-phone-question");
    if (qi === 3) await shot(phones[0], "15-phone-hint-active");
    // QuickThinker always right, SkyHigh right on even questions, NovaStar usually wrong
    const pick = (p, choice) => p.click(`[data-testid="answer-option-${L[choice]}"]:not([disabled])`).catch(async () => {
      // option hidden by a Hint – choose another wrong one
      for (let k = 0; k < 4; k++) if (k !== choice && k !== ci) { try { await p.click(`[data-testid="answer-option-${L[k]}"]:not([disabled])`, { timeout: 800 }); return; } catch {} }
    });
    await pick(phones[0], ci);
    await pick(phones[1], qi % 2 === 0 ? ci : (ci + 1) % 4);
    await pick(phones[2], qi === 4 ? ci : (ci + 2) % 4);
    if (qi === 0) { await sleep(300); await shot(phones[0], "10-phone-locked-in"); }
    await t.waitForFunction(() => /13 of 13 participants answered/.test(document.querySelector('[data-testid="trainer-answered-count"]')?.textContent || ""), null, { timeout: 15000 });
    if (qi === 0) await shot(t, "11-console-question-live");
    await t.click('[data-testid="trainer-close-reveal-button"]');
    await phones[0].waitForSelector('[data-testid="reveal-result-banner"]');
    if (qi === 0) {
      await shot(t, "12-console-reveal");
      await shot(phones[0], "13-phone-reveal-correct", true);
      await shot(phones[2], "13b-phone-reveal-incorrect", true);
    }
    if (qi === 2) {
      await phones[0].waitForSelector('[data-testid="boost-picker"]');
      await shot(phones[0], "14-phone-momentum-boost");
      await phones[0].click('[data-testid="boost-option-hint"]');
      await phones[0].waitForSelector('[data-testid="boost-ready"]');
    }
    if (qi === 4) {
      await t.click('[data-testid="trainer-standings-button"]');
      await t.waitForSelector('[data-testid="trainer-leaderboard-stage"]');
      await phones[0].waitForSelector('[data-testid="player-leaderboard-view"]');
      await shot(t, "16-console-standings");
      await shot(phones[1], "17-phone-standings");
    }
    if (qi === 5) {
      await t.click('[data-testid="trainer-pause-resume-button"]');
      await phones[0].waitForSelector('[data-testid="player-paused-banner"]');
      await shot(phones[0], "18-phone-paused");
      await t.click('[data-testid="trainer-pause-resume-button"]');
    }
    await t.click('[data-testid="trainer-next-question-button"]');
  }
  await phones[0].waitForSelector('[data-testid="my-results-panel"]');
  await shot(phones[0], "19-phone-results", true);
  await phones[2].waitForSelector('[data-testid="my-results-panel"]');
  await phones[2].click('[data-testid="results-review-incorrect-questions-button"]');
  await shot(phones[2], "20-phone-results-review", true);
  await t.waitForSelector('[data-testid="session-summary-table"]');
  await shot(t, "21-console-session-summary", true);

  await t.goto(BASE + "/trainer/reports");
  await t.waitForSelector('[data-testid="reports-learner-table"]');
  await shot(t, "22-trainer-reports", true);

  // Solo demo still works
  const solo = await (await browser.newContext({ ...devices["iPhone 13"] })).newPage();
  watch(solo, "solo");
  await solo.goto(BASE + "/play");
  await solo.click('[data-testid="demo-start-button"]');
  await solo.waitForSelector('[data-testid="demo-question-text"]');
  await shot(solo, "23-solo-demo");

  // Suspended licence view
  const b = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: SCALE })).newPage();
  await b.goto(BASE + "/trainer/login");
  await b.click('[data-testid="demo-account-trainer-trainer.bradford"]');
  await b.click('[data-testid="trainer-login-submit-button"]');
  await b.waitForSelector('[data-testid="licence-banner"]');
  await shot(b, "24-suspended-licence");

  console.log("CONSOLE ERRORS:", errors.length ? "\n" + errors.join("\n") : "none");
  await browser.close();
})().catch((e) => { console.error("FAILED", e); console.log("errors so far", errors); process.exit(1); });
