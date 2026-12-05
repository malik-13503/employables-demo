import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Lightbulb, CheckCircle2, XCircle, Trophy, FlaskConical, ArrowRight } from "lucide-react";
import { publicApi } from "@/lib/api";
import { SiteNav } from "@/components/site/SiteNav";
import { AnswerOption } from "@/components/game/AnswerOption";
import { CountdownBar } from "@/components/game/Countdown";
import { Leaderboard } from "@/components/game/Leaderboard";
import { MomentumMeter, BoostPicker, BoostBadge } from "@/components/game/Momentum";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";

const TIMER = 20;
const BOTS = ["Sam (sim)", "Priya (sim)", "Jordan (sim)", "Megan (sim)", "Tyrone (sim)"];

const rows = (players) => [...players].sort((a, b) => b.coins - a.coins).map((p, i, arr) => ({ rank: arr.findIndex((x) => x.coins === p.coins) + 1, nickname: p.nickname, coins: p.coins, streak: 0, is_me: p.id === "you" }));

export default function DemoPlay() {
  const [qs, setQs] = useState([]);
  const [nick, setNick] = useState("");
  const [timed, setTimed] = useState(false);
  const [stage, setStage] = useState("setup");
  const [qi, setQi] = useState(0);
  const [players, setPlayers] = useState([]);
  const [answers, setAnswers] = useState([]);
  const [choice, setChoice] = useState(null);
  const [first, setFirst] = useState(null);
  const [streak, setStreak] = useState(0);
  const [momentum, setMomentum] = useState(0);
  const [offer, setOffer] = useState(false);
  const [boost, setBoost] = useState(null);
  const startRef = useRef(0);

  useEffect(() => { publicApi.get("/demo/interview-roulette").then((r) => setQs(r.data)); }, []);
  const q = qs[qi];
  const curBoost = boost?.qi === qi ? boost : null;

  const start = () => {
    setPlayers([{ id: "you", nickname: nick.trim() || "You", coins: 0 }, ...BOTS.map((b) => ({ id: b, nickname: b, coins: 0 }))]);
    setQi(0); setAnswers([]); setStreak(0); setMomentum(0); setOffer(false); setBoost(null); setFirst(null); setChoice(null); setStage("question"); startRef.current = Date.now();
  };

  const answer = useCallback((i) => {
    if (stage !== "question" || !q || (curBoost?.hidden === i && i >= 0) || (first != null && i === first)) return;
    const correct = i === q.correct_index;
    if (i >= 0 && !correct && first == null && curBoost?.kind === "second_chance") { setFirst(i); return; }
    const remaining = Math.max(0, TIMER - (Date.now() - startRef.current) / 1000);
    let s = streak, m = momentum, coins = 0;
    if (correct) {
      if (first == null) { s += 1; m += 1; }
      coins = 100 + (timed ? Math.round(50 * remaining / TIMER) : 0) + Math.min(100, 25 * (s - 1)) + (curBoost?.kind === "coins" ? 100 : 0);
    } else if (curBoost?.kind !== "shield") { s = 0; m = 0; }
    if (m >= 3) { m = 0; if (qi < qs.length - 1) setOffer(true); }
    setStreak(s); setMomentum(m); setChoice(i);
    setAnswers((a) => [...a, { q, choice: first ?? i, correct: first == null && correct, coins, shielded: !correct && curBoost?.kind === "shield", retry: first != null }]);
    setPlayers((ps) => ps.map((p) => (p.id === "you" ? { ...p, coins: p.coins + coins } : Math.random() < 0.65 ? { ...p, coins: p.coins + 100 + Math.round(Math.random() * (timed ? 50 : 0)) } : p)));
    setStage("reveal");
  }, [stage, q, streak, momentum, timed, curBoost, first, qi, qs.length]);

  const choose = async (kind) => {
    const nq = qs[qi + 1];
    const wrong = [0, 1, 2, 3].filter((x) => x !== nq.correct_index);
    setBoost({ kind, qi: qi + 1, hidden: kind === "hint" ? wrong[Math.floor(Math.random() * 3)] : null });
    setOffer(false);
  };

  const next = useCallback(() => {
    setOffer(false);
    if (qi >= qs.length - 1) { setStage("done"); return; }
    setQi((x) => x + 1); setChoice(null); setFirst(null); setStage("question"); startRef.current = Date.now();
  }, [qi, qs.length]);

  useEffect(() => {
    if (stage === "question" && timed) { const id = setTimeout(() => answer(-1), TIMER * 1000); return () => clearTimeout(id); }
    return undefined;
  }, [stage, timed, qi, answer]);

  useEffect(() => {
    const onKey = (e) => {
      if (stage === "question") { const i = "1234".indexOf(e.key) >= 0 ? "1234".indexOf(e.key) : "abcd".indexOf(e.key.toLowerCase()); if (i >= 0) answer(i); }
      else if (stage === "reveal" && e.key === "Enter") next();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [stage, answer, next]);

  const meCoins = players.find((p) => p.id === "you")?.coins ?? 0;
  const correctCount = answers.filter((a) => a.correct).length;
  const lb = useMemo(() => rows(players), [players]);
  const last = answers.at(-1);

  return (
    <div className="min-h-screen emp-grid overflow-x-clip" data-testid="demo-play" data-stage={stage}>
      <SiteNav />
      <main className="max-w-md mx-auto px-4 py-6 space-y-4">
        <p className="inline-flex items-center gap-2 rounded-full bg-slate-800 border border-slate-700 px-3 py-1 text-xs text-slate-300" data-testid="demo-sim-label"><FlaskConical className="w-3.5 h-3.5" aria-hidden="true" />Solo demo · simulated players · nothing is saved</p>
        {stage === "setup" && (
          <div className="rounded-3xl bg-slate-900/90 border border-slate-800 p-6" data-testid="demo-setup">
            <p className="font-num text-xs font-bold tracking-widest text-cyan-300">GAME 02 · INTERVIEW PREPARATION</p>
            <h1 className="mt-2 font-display font-black text-3xl text-white">Interview <span className="text-amber-300">Roulette</span></h1>
            <p className="mt-2 text-slate-400 text-sm">Ten real UK interview scenarios. Earn coins for correct answers. Get three in a row to fill your Momentum meter and choose a boost for the next question.</p>
            <label htmlFor="demo-nick" className="block mt-5 text-sm font-semibold text-slate-200">Your nickname</label>
            <Input id="demo-nick" value={nick} onChange={(e) => setNick(e.target.value.slice(0, 16))} placeholder="e.g. QuickThinker" className="mt-2 h-12 bg-slate-950 border-slate-700" data-testid="demo-nickname-input" />
            <p className="mt-1 text-xs text-slate-500">Please don't use your real name.</p>
            <div className="mt-4 flex items-center justify-between rounded-xl border border-slate-800 p-3">
              <div><p className="text-sm font-semibold text-white">20-second timer</p><p className="text-xs text-slate-400">Off by default. Speed bonus coins when on.</p></div>
              <Switch checked={timed} onCheckedChange={setTimed} aria-label="20-second timer" data-testid="demo-timer-switch" />
            </div>
            <p className="mt-4 text-xs text-slate-400">You'll compete against five simulated opponents. This demo is not real multiplayer.</p>
            <button onClick={start} disabled={!qs.length} className="mt-5 w-full h-14 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold disabled:opacity-40" data-testid="demo-start-button">Start solo demo</button>
            <p className="mt-3 text-center text-sm text-slate-400">Playing with a group? <Link to="/join" className="text-cyan-300 underline">Join a live game</Link></p>
          </div>
        )}
        {q && ["question", "reveal"].includes(stage) && (
          <>
            <div className="flex items-center justify-between text-sm">
              <span className="font-num font-bold text-slate-300" data-testid="demo-progress">Question {qi + 1} / {qs.length}</span>
              <MomentumMeter value={momentum} testId="demo-momentum-meter" />
              <span className="font-num font-bold text-yellow-300" data-testid="demo-coins">{meCoins.toLocaleString("en-GB")} coins</span>
            </div>
            <div className="h-2 rounded-full bg-slate-800 overflow-hidden"><div className="h-full bg-gradient-to-r from-cyan-400 to-amber-400" style={{ width: `${((qi + (stage === "reveal" ? 1 : 0)) / qs.length) * 100}%` }} /></div>
            <div className="rounded-2xl bg-slate-900 border border-slate-800 p-5 emp-rise" key={qi}>
              <div className="flex justify-between text-[11px] font-bold uppercase tracking-wider"><span className="text-cyan-300">{q.subtopic_label}</span><span className="text-slate-400">{q.difficulty}</span></div>
              <h2 className="mt-3 font-semibold text-white text-lg leading-snug" data-testid="demo-question-text">{q.question}</h2>
              {timed && stage === "question" && <div className="mt-4"><CountdownBar remainingMs={TIMER * 1000} durationMs={TIMER * 1000} paused={false} testId="demo-countdown" /></div>}
            </div>
            {stage === "question" && curBoost && <BoostBadge kind={curBoost.kind} testId="demo-active-boost" />}
            {stage === "question" && first != null && <p role="status" className="rounded-xl bg-amber-400 text-slate-950 font-bold px-3 py-2 text-sm" data-testid="demo-second-chance-banner">Not quite – Second Chance! Pick another answer.</p>}
            {stage === "reveal" && (
              <div className={`rounded-2xl border-2 p-4 flex items-center gap-3 ${last?.coins ? "bg-emerald-950/80 border-emerald-400" : "bg-rose-950/70 border-rose-400"}`} role="status" data-testid="demo-feedback">
                {last?.coins ? <CheckCircle2 className="w-8 h-8 text-emerald-300" aria-hidden="true" /> : <XCircle className="w-8 h-8 text-rose-300" aria-hidden="true" />}
                <div className="flex-1">
                  <p className="font-display font-bold text-white">{last?.coins ? "CORRECT!" : choice === -1 ? "TIME'S UP" : "INCORRECT"}</p>
                  {last?.retry && last.coins > 0 && <p className="text-xs text-amber-200">Correct on your Second Chance. Your learning score records your first answer.</p>}
                  {last?.shielded && <p className="text-xs text-cyan-200">Streak Shield used – your streak is safe.</p>}
                </div>
                {last?.coins > 0 && <span className="font-num font-black text-xl text-yellow-300">+{last.coins}</span>}
              </div>
            )}
            <div className="grid gap-3">
              {q.options.map((o, i) => stage === "question" && curBoost?.hidden === i ? null : (
                <AnswerOption key={i} index={i} text={o} testId={`demo-option-${"abcd"[i]}`}
                  disabled={stage !== "question" || curBoost?.hidden === i || first === i} onClick={() => answer(i)}
                  state={stage === "question" ? (curBoost?.hidden === i ? "faded" : first === i ? "wrong" : "idle") : i === q.correct_index ? "correct" : (choice === i || last?.choice === i) ? "wrong" : "faded"} />
              ))}
            </div>
            {stage === "question" && <p className="text-center text-xs text-slate-500">Tip: press 1–4 or A–D to answer.</p>}
            {stage === "reveal" && (
              <>
                <div className="rounded-2xl bg-indigo-950/60 border border-indigo-500/40 p-4 flex gap-3" data-testid="demo-explanation"><Lightbulb className="w-5 h-5 text-amber-300 shrink-0" aria-hidden="true" /><p className="text-sm text-slate-200">{q.explanation}</p></div>
                {offer && <BoostPicker onChoose={choose} />}
                {boost?.qi === qi + 1 && <BoostBadge kind={boost.kind} testId="demo-boost-ready" next />}
                <Leaderboard rows={lb} limit={6} testId="demo-live-leaderboard" />
                <button onClick={next} className="w-full h-12 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold inline-flex items-center justify-center gap-2" data-testid="demo-next-button">
                  {qi >= qs.length - 1 ? "See results" : offer ? "Skip boost – next question" : "Next question"} <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </>
            )}
          </>
        )}
        {stage === "done" && (
          <div className="space-y-4" data-testid="demo-results">
            <div className="rounded-3xl border-2 border-amber-400/70 bg-gradient-to-br from-amber-500/25 via-indigo-900/40 to-slate-900 p-6 text-center">
              <Trophy className="w-10 h-10 mx-auto text-amber-300" aria-hidden="true" />
              <p className="mt-2 text-xs font-bold uppercase tracking-widest text-amber-200">Coin champion</p>
              <p className="font-display font-black text-2xl text-white" data-testid="demo-winner">{lb[0]?.nickname}</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-slate-800/70 p-3"><p className="text-[11px] font-bold uppercase text-slate-400">Learning score</p><p className="font-num font-extrabold text-2xl text-cyan-300" data-testid="demo-learning-score">{Math.round((100 * correctCount) / qs.length)}%</p><p className="text-[11px] text-slate-500">{correctCount} of {qs.length} correct · never affected by boosts</p></div>
              <div className="rounded-xl bg-slate-800/70 p-3"><p className="text-[11px] font-bold uppercase text-slate-400">Coins</p><p className="font-num font-extrabold text-2xl text-yellow-300">{meCoins.toLocaleString("en-GB")}</p><p className="text-[11px] text-slate-500">Entertainment only</p></div>
            </div>
            <Leaderboard rows={lb} title="Final leaderboard" testId="demo-final-leaderboard" />
            {answers.some((a) => !a.correct) && (
              <section className="rounded-2xl bg-slate-900/80 border border-slate-800 p-4" data-testid="demo-review">
                <h2 className="font-bold text-white">Questions to revisit</h2>
                <ol className="mt-3 space-y-3">{answers.filter((a) => !a.correct).map((a) => (
                  <li key={a.q.id} className="rounded-xl bg-slate-800/60 p-3 text-sm"><p className="font-semibold text-white">{a.q.question}</p><p className="mt-1 text-emerald-200">Correct answer: {a.q.options[a.q.correct_index]}</p><p className="mt-1 text-slate-300">{a.q.explanation}</p></li>
                ))}</ol>
              </section>
            )}
            <button onClick={() => setStage("setup")} className="w-full h-12 rounded-xl bg-amber-400 text-slate-950 font-extrabold" data-testid="demo-play-again">Play again</button>
          </div>
        )}
      </main>
    </div>
  );
}
