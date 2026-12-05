// Plays a full live game in real browsers – the host screen plus three different phones and ten demo players –
// and saves screenshots of every step.  Usage: node tests/ui_walkthrough.js [baseUrl] [outDir] [scale]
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
  const shot = async (page, name, full = false) => {
    await sleep(500);
    // nothing may ever push a phone screen wider than the phone (it would make the browser zoom out)
    const o = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
    if (o.sw > o.cw + 1) errors.push(`${name}: page is ${o.sw}px wide on a ${o.cw}px screen`);
    await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: full });
    console.log("shot", name);
  };

  // ---- Home, on a laptop and a phone
  const hctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: SCALE });
  const h = await hctx.newPage();
  watch(h, "host");
  await h.goto(BASE + "/");
  await h.waitForSelector('[data-testid="home-join"]');
  await shot(h, "01-home-desktop");

  // ---- Host creates a game (no account)
  await h.click('[data-testid="home-host"]');
  await h.waitForSelector('[data-testid="create-game"]');
  await shot(h, "02-host-setup", true);
  await h.click('[data-testid="create-game"]');
  await h.waitForSelector('[data-testid="host-lobby"]');
  const code = (await h.textContent('[data-testid="host-room-code"]')).trim();
  const hostToken = await h.evaluate((c) => localStorage.getItem(`ir_host_${c}`), code);
  console.log("game", code);
  await shot(h, "03-host-lobby-empty");

  // ---- Three phones join
  const players = [
    { name: "Margaret", device: devices["iPhone 13"] },
    { name: "Winston", device: devices["Pixel 5"] },
    { name: "Jean", device: devices["iPhone SE"] },
  ];
  const phones = [];
  for (const [i, p] of players.entries()) {
    const ctx = await browser.newContext({ ...p.device });
    const pg = await ctx.newPage();
    watch(pg, p.name);
    if (i === 0) {
      await pg.goto(BASE + "/");
      await shot(pg, "04-phone-home");
      await pg.click('[data-testid="home-join"]');
      await pg.fill('[data-testid="join-code-input"]', code.toLowerCase());
      await shot(pg, "05-phone-join-code");
      await pg.click('[data-testid="join-code-next"]');
    } else {
      await pg.goto(`${BASE}/join/${code}`); // the QR code opens this link
    }
    await pg.waitForSelector('[data-testid="join-name-input"]');
    await pg.fill('[data-testid="join-name-input"]', p.name);
    if (i === 0) await shot(pg, "06-phone-join-name");
    await pg.click('[data-testid="join-submit"]');
    await pg.waitForSelector('[data-testid="player-lobby"]');
    phones.push(pg);
  }
  await shot(phones[0], "07-phone-lobby", true);

  // Winston turns on extra large text from the lobby
  await phones[1].click('[data-testid="text-size-button"] >> nth=0');
  await phones[1].waitForSelector('[data-testid="text-size-panel"]');
  await shot(phones[1], "08-phone-text-size-panel");
  await phones[1].click('[data-testid="text-size-xlarge"]');

  // Ten demo players fill the room
  await h.click('[data-testid="host-add-demo"]');
  await h.waitForFunction(() => document.querySelector('[data-testid="host-player-count"]')?.textContent.trim() === "13 players");
  await shot(h, "09-host-lobby-full");

  // On a projector nobody can scroll: the whole question, every answer and the "why" must sit above the host's controls,
  // on the common screen sizes. Checked on every question, before and after the answer is shown.
  const SIZES = [{ width: 1280, height: 720 }, { width: 1920, height: 1080 }, { width: 1440, height: 900 }];
  const fitsOnProjector = async (label, shots = false) => {
    for (const vp of SIZES) {
      await h.setViewportSize(vp);
      await sleep(250);
      const r = await h.evaluate(() => {
        const bar = document.querySelector('[data-testid="host-controls"]').getBoundingClientRect().top;
        const els = [...document.querySelectorAll('[data-testid="host-question"] [data-testid^="host-answer-"]:not([data-testid$="-count"]), [data-testid="host-explanation"]')];
        const answered = document.querySelector('[data-testid="host-answered"]');
        if (answered) els.push(answered.parentElement);
        return { bar, bottom: Math.max(...els.map((e) => e.getBoundingClientRect().bottom)), wide: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1 };
      });
      if (r.bottom > r.bar + 1) errors.push(`${label} at ${vp.width}x${vp.height}: the question goes under the host controls (${Math.round(r.bottom)}px > ${Math.round(r.bar)}px)`);
      if (r.wide) errors.push(`${label} at ${vp.width}x${vp.height}: the host screen is wider than the window`);
      if (shots && vp.width !== 1440) await shot(h, `${label}-${vp.width}x${vp.height}`);
    }
  };

  const state = async () => (await (await hctx.request.get(`${BASE}/api/host/rooms/${code}/state`, { headers: { "X-Host-Token": hostToken } })).json());
  const L = "abcd";
  const answer = async (pg, choice, ci, name) => {
    let pickIdx = choice;
    if (!(await pg.$(`[data-testid="answer-${L[pickIdx]}"]`))) pickIdx = [0, 1, 2, 3].find((k) => k !== ci && k !== choice); // hidden by a hint
    await pg.click(`[data-testid="answer-${L[pickIdx]}"]`);
    if (name) await shot(pg, name);
    await pg.click('[data-testid="confirm-answer"]');
    await pg.waitForSelector('[data-testid="answer-sent"]');
  };

  await h.click('[data-testid="host-primary"]'); // Start the game
  for (let qi = 0; qi < 10; qi++) {
    await h.waitForFunction((q) => document.querySelector('[data-testid="host-progress"]')?.textContent.includes(`Question ${q + 1} `), qi);
    // the big screen spins the topic wheel before each question
    if (qi === 0) {
      await h.waitForSelector('[data-testid="spin-reveal"]');
      await shot(h, "11b-host-wheel-spinning");
      await h.waitForSelector('[data-testid="spin-reveal"][data-landed="true"]');
      await shot(h, "11c-host-wheel-landed");
    }
    await h.waitForSelector('[data-testid="spin-reveal"]', { state: "detached", timeout: 10000 });
    await phones[0].waitForSelector('[data-testid="answer-options"]');
    const s = await state();
    const ci = s.question.correct_index;
    if (qi === 0) { await shot(phones[0], "10-phone-question"); await shot(phones[1], "11-phone-question-extra-large-text"); await shot(h, "12-host-question"); }
    if (qi === 3) await shot(phones[0], "17-phone-hint-active");
    // Margaret is always right, Winston is right on even questions, Jean is usually wrong
    await answer(phones[0], ci, ci, qi === 0 ? "13-phone-answer-chosen" : null);
    if (qi === 0) await shot(phones[0], "14-phone-answer-sent");
    await answer(phones[1], qi % 2 === 0 ? ci : (ci + 1) % 4, ci);
    await answer(phones[2], qi === 4 ? ci : (ci + 2) % 4, ci);
    await h.waitForFunction(() => /13 of 13 have answered/.test(document.querySelector('[data-testid="host-answered"]')?.textContent || ""), null, { timeout: 20000 });
    await fitsOnProjector(qi === 0 ? "15b-host-question" : `host question ${qi + 1}`, qi === 0);
    if (qi === 0) await shot(h, "15-host-everyone-answered");
    await h.click('[data-testid="host-primary"]'); // Show the answer
    await phones[0].waitForSelector('[data-testid="result-banner"]');
    await phones[2].waitForSelector('[data-testid="result-banner"]');
    await fitsOnProjector(qi === 0 ? "16e-host-reveal" : `host answer ${qi + 1}`, qi === 0);
    if (qi === 0) {
      await shot(h, "16a-host-reveal");
      await shot(phones[0], "16b-phone-right", true);
      await shot(phones[2], "16c-phone-wrong", true);
    }
    if (qi === 2) {
      await phones[0].waitForSelector('[data-testid="reward-chooser"]');
      await shot(phones[0], "16d-phone-bonus-reward");
      await phones[0].click('[data-testid="reward-hint"]');
      await phones[0].waitForSelector('[data-testid="reward-ready"]');
    }
    if (qi === 4) {
      await h.click('[data-testid="host-show-scores"]');
      await h.waitForSelector('[data-testid="host-scores"]');
      await phones[1].waitForSelector('[data-testid="player-scores"]');
      await shot(h, "18-host-scores");
      await shot(phones[1], "19-phone-scores");
    }
    if (qi === 5) {
      await h.click('[data-testid="host-pause"]');
      await phones[0].waitForSelector('[data-testid="player-paused"]');
      await shot(phones[0], "20-phone-paused");
      await shot(h, "21-host-paused");
      await h.click('[data-testid="host-primary"]'); // Carry on
      await h.waitForSelector('[data-testid="host-paused"]', { state: "detached" });
    }
    await h.click('[data-testid="host-primary"]'); // Next question / See the final results
  }
  await h.waitForSelector('[data-testid="host-results-table"]');
  await h.waitForSelector('[data-testid="confetti"]');
  await sleep(900);
  await shot(h, "21b-host-celebration");
  await sleep(4500); // let the confetti fall away for the full-page shot
  await shot(h, "22-host-final-results", true);
  await phones[0].waitForSelector('[data-testid="my-results"]');
  await shot(phones[0], "23-phone-results", true);
  await phones[2].waitForSelector('[data-testid="review-toggle"]');
  await phones[2].click('[data-testid="review-toggle"]');
  await shot(phones[2], "24-phone-results-review", true);

  // Play again: everyone goes back to the lobby without rejoining
  await h.click('[data-testid="host-primary"]');
  await phones[0].waitForFunction(() => /round 2/.test(document.querySelector('[data-testid="player-lobby"]')?.textContent || ""));
  await shot(phones[0], "25-phone-round-2-lobby");

  // Practice on your own
  const solo = await (await browser.newContext({ ...devices["iPhone 13"] })).newPage();
  watch(solo, "practice");
  await solo.goto(BASE + "/practice");
  await solo.click('[data-testid="practice-start"]');
  await solo.waitForSelector('[data-testid="practice-question"]');
  await solo.click('[data-testid="practice-answer-b"]');
  await shot(solo, "26-practice-question");
  await solo.click('[data-testid="practice-confirm"]');
  await solo.waitForSelector('[data-testid="practice-explanation"]');
  await shot(solo, "27-practice-answer", true);

  console.log("CONSOLE ERRORS:", errors.length ? "\n" + errors.join("\n") : "none");
  await browser.close();
  if (errors.length) process.exit(2);
})().catch((e) => { console.error("FAILED", e); console.log("errors so far", errors); process.exit(1); });
