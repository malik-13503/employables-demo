// Shows EVERY question in the bank on the host screen, before and after the answer, at three common projector sizes,
// and fails if anything would need scrolling (nobody can scroll a projector).
// Usage: node tests/projector_check.js [baseUrl]
const { chromium } = require("playwright");

const BASE = process.argv[2] || "http://127.0.0.1:8000";
const SIZES = [{ width: 1280, height: 720 }, { width: 1440, height: 900 }, { width: 1920, height: 1080 }];
const BANK = 36; // questions in backend/questions.py
const HDR = { "Content-Type": "application/json", "X-Requested-With": "employables" };
const problems = [];

(async () => {
  const proxy = process.env.HTTPS_PROXY || process.env.https_proxy;
  const remote = !/^http:\/\/(127\.0\.0\.1|localhost)/.test(BASE);
  const browser = await chromium.launch(remote && proxy ? { proxy: { server: proxy } } : {});
  const ctx = await browser.newContext({ viewport: SIZES[1] });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => problems.push(`page error: ${e.message}`));

  const post = async (path, body, token) => {
    const r = await ctx.request.post(`${BASE}/api${path}`, { headers: { ...HDR, ...(token ? { "X-Host-Token": token } : {}) }, data: body || {} });
    if (!r.ok()) throw new Error(`${path} -> ${r.status()} ${await r.text()}`);
    return r.json();
  };
  const { code, host_token: token } = await post("/rooms", { length: 20, difficulty: "mixed", timer: 0 });
  const host = (action, body) => post(`/host/rooms/${code}/${action}`, body, token);
  const state = async () => (await ctx.request.get(`${BASE}/api/host/rooms/${code}/state`, { headers: { "X-Host-Token": token } })).json();
  await host("add_bots", { count: 10 });

  await page.goto(BASE + "/");
  await page.evaluate(([c, t]) => localStorage.setItem(`ir_host_${c}`, t), [code, token]);
  await page.goto(`${BASE}/host/${code}`);
  await page.waitForSelector('[data-testid="host-lobby"]');

  const check = async (label) => {
    for (const vp of SIZES) {
      await page.setViewportSize(vp);
      await page.waitForTimeout(200);
      const r = await page.evaluate(() => {
        const bar = document.querySelector('[data-testid="host-controls"]').getBoundingClientRect().top;
        const els = [...document.querySelectorAll('[data-testid="host-question"] [data-testid^="host-answer-"]:not([data-testid$="-count"]), [data-testid="host-explanation"]')];
        const answered = document.querySelector('[data-testid="host-answered"]');
        if (answered) els.push(answered.parentElement);
        return { bar, bottom: Math.max(...els.map((e) => e.getBoundingClientRect().bottom)), wide: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1 };
      });
      if (r.bottom > r.bar + 1) problems.push(`${label} at ${vp.width}x${vp.height}: ${Math.round(r.bottom - r.bar)}px too tall`);
      if (r.wide) problems.push(`${label} at ${vp.width}x${vp.height}: wider than the screen`);
    }
  };

  const seen = new Set();
  let total = 0;
  for (let round = 1; round <= 5; round++) {
    await host("start");
    for (;;) {
      const s = await state();
      if (s.phase === "finished") break;
      const q = s.question;
      await page.waitForFunction((text) => document.querySelector('[data-testid="host-question-text"]')?.textContent === text && document.querySelector('[data-testid="host-question"]')?.dataset.reveal === "false", q.question);
      await page.waitForSelector('[data-testid="spin-reveal"]', { state: "detached", timeout: 10000 });
      await check(`${q.id} question`);
      await host("reveal");
      await page.waitForSelector('[data-testid="host-explanation"]');
      await check(`${q.id} answer`);
      seen.add(q.id);
      total += 1;
      await host("next");
      await page.waitForFunction((text) => document.querySelector('[data-testid="host-question-text"]')?.textContent !== text, q.question);
    }
    if (seen.size >= BANK) break;
    await host("again");
    await page.waitForSelector('[data-testid="host-lobby"]');
  }
  console.log(`checked ${seen.size} different questions (${total} shown) at ${SIZES.map((v) => `${v.width}x${v.height}`).join(", ")}`);
  console.log("PROBLEMS:", problems.length ? "\n" + problems.join("\n") : "none");
  await browser.close();
  process.exit(problems.length ? 2 : 0);
})().catch((e) => { console.error("FAILED", e); console.log(problems.join("\n")); process.exit(1); });
