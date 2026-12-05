import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { Loader2, PauseCircle, Coins, Flame, CheckCircle2, XCircle, Clock, Sparkles, Users, Lightbulb } from "lucide-react";
import { toast } from "sonner";
import { getPlayer, clearPlayer } from "@/lib/api";
import { useRoomSocket } from "@/lib/live";
import { LiveBadge } from "@/components/game/LiveBadge";
import { OfficialLogo } from "@/components/game/Brand";
import { AnimatedNumber } from "@/components/game/AnimatedNumber";
import { AnswerOption } from "@/components/game/AnswerOption";
import { CountdownBar } from "@/components/game/Countdown";
import { Leaderboard } from "@/components/game/Leaderboard";
import { MyResults } from "@/components/game/Results";
import { MomentumMeter, BoostPicker, BoostBadge } from "@/components/game/Momentum";

const PlayerHeader = ({ d, coins, status }) => (
  <header className="sticky top-0 z-30 backdrop-blur-md bg-slate-950/85 border-b border-slate-800">
    <div className="max-w-md mx-auto px-4 h-16 flex items-center gap-3">
      <OfficialLogo className="h-12" testId="player-header-logo" eager />
      <span className="text-xs text-slate-400 truncate flex-1" data-testid="player-nickname">{d.me.nickname}</span>
      {d.q_index >= 0 && d.phase !== "finished" && <span className="text-xs font-bold text-slate-300 font-num" data-testid="player-question-progress">Q{d.q_index + 1}/{d.total}</span>}
      {d.phase !== "lobby" && d.phase !== "finished" && <MomentumMeter value={d.me.momentum} compact testId="player-momentum-meter" />}
      {d.me.streak >= 2 && <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 border border-amber-500/40 text-amber-300 text-xs font-bold px-2 py-0.5" aria-label={`${d.me.streak} streak`}><Flame className="w-3.5 h-3.5" aria-hidden="true" />{d.me.streak}</span>}
      <span className="inline-flex items-center gap-1.5 rounded-full bg-yellow-500/15 border border-yellow-500/40 px-3 py-1" aria-label="Your coins">
        <Coins className="w-4 h-4 text-yellow-300" aria-hidden="true" />
        <AnimatedNumber value={coins} className="text-sm font-extrabold text-yellow-200" testId="player-coin-balance" />
      </span>
      <span className="text-xs font-bold text-slate-300" data-testid="player-rank">#{d.me.rank}</span>
    </div>
    <div className="max-w-md mx-auto px-4 pb-2 -mt-1 flex justify-end"><LiveBadge status={status} /></div>
  </header>
);

const Lobby = ({ d }) => (
  <div className="text-center pt-8 emp-rise" data-testid="player-lobby">
    <OfficialLogo className="h-36 sm:h-44" testId="lobby-logo" eager />
    <h1 className="mt-6 font-display font-black text-3xl text-white">You're in, {d.me.nickname}!</h1>
    <p className="mt-3 text-slate-400">Waiting for your trainer to start the game…</p>
    <p className="mt-6 inline-flex items-center gap-2 rounded-full bg-slate-800 px-4 py-2 text-sm text-slate-200" data-testid="player-lobby-count"><Users className="w-4 h-4" aria-hidden="true" />{d.player_count} {d.player_count === 1 ? "player" : "players"} in the room</p>
    <div className="mt-10 text-left rounded-2xl bg-slate-900/80 border border-slate-800 p-5 text-sm text-slate-300 space-y-2">
      <p className="font-bold text-white">How to play</p>
      <p>Tap an answer – once you tap, it's locked in.</p>
      <p>Correct answers earn coins. Answer fast and keep a streak going for bonuses.</p>
      <p>Get three right in a row to fill your Momentum meter and choose a boost for the next question.</p>
    </div>
  </div>
);

const QuestionCard = ({ q, d }) => (
  <div className="rounded-2xl bg-slate-900 border border-slate-800 p-5 shadow-2xl">
    <div className="flex items-center justify-between gap-2 mb-3">
      <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-cyan-300">{q.subtopic}</span>
      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{q.difficulty}</span>
    </div>
    <h1 className="font-semibold text-white text-lg sm:text-xl leading-snug" data-testid="question-text">{q.question}</h1>
    {d.timer ? <div className="mt-4"><CountdownBar remainingMs={d.remaining_ms} durationMs={d.duration_ms} paused={d.paused} testId="player-countdown" /></div>
      : d.phase === "question" && <p className="mt-4 text-xs text-slate-400 inline-flex items-center gap-1"><Clock className="w-3.5 h-3.5" aria-hidden="true" />Take your time – your trainer will close this question.</p>}
  </div>
);

const QuestionView = ({ d, send, lastError }) => {
  const [pending, setPending] = useState(null);
  useEffect(() => setPending(null), [d.q_index, d.my_answer?.choice, d.my_answer?.retry_pending, d.my_answer?.retry_choice]);
  useEffect(() => { if (lastError) setPending(null); }, [lastError]);
  const ma = d.my_answer;
  const retry = !!ma?.retry_pending;
  const locked = (ma && !retry) || pending != null;
  const hidden = d.question.hidden_option;
  const boost = d.me.active_boost?.q_index === d.q_index ? d.me.active_boost.kind : null;
  const submit = async (i) => {
    if (locked || d.paused || i === hidden || (retry && i === ma.choice)) return;
    setPending(i);
    if (!send({ type: "answer", q_index: d.q_index, choice: i })) {
      setPending(null);
      toast.error("Reconnecting – tap your answer again in a moment.");
    }
  };
  const stateOf = (i) => {
    if (i === hidden) return "faded";
    if (retry) return i === ma.choice ? "wrong" : "idle";
    const sel = pending ?? ma?.retry_choice ?? ma?.choice;
    return sel == null ? "idle" : sel === i ? "selected" : "locked-other";
  };
  return (
    <div className="space-y-4 pt-4 emp-rise" key={d.q_index}>
      <QuestionCard q={d.question} d={d} />
      {boost && <BoostBadge kind={boost} />}
      {retry && <p role="status" className="rounded-xl bg-amber-400 text-slate-950 font-bold px-3 py-2 text-sm" data-testid="second-chance-banner">Not quite – Second Chance! Pick another answer.</p>}
      <div className="grid gap-3" data-testid="answer-options">
        {d.question.options.map((o, i) => i === hidden ? null : (
          <AnswerOption key={i} index={i} text={o} testId={`answer-option-${"abcd"[i]}`}
            disabled={locked || d.paused || (retry && i === ma.choice)} state={stateOf(i)} onClick={() => submit(i)} />
        ))}
      </div>
      <p className="text-center text-sm text-slate-400" aria-live="polite" data-testid="answer-status">
        {locked ? "Answer locked in – waiting for the reveal…" : `${d.answered_count} of ${d.player_count} have answered`}
      </p>
    </div>
  );
};

const RevealView = ({ d, send }) => {
  const reduce = useReducedMotion();
  const q = d.question;
  const mine = d.my_answer;
  const ok = mine?.game_correct;
  const nextBoost = d.me.active_boost && d.me.active_boost.q_index === d.q_index + 1 ? d.me.active_boost.kind : null;
  const choose = async (k) => {
    if (!send({ type: "boost", kind: k })) toast.error("Reconnecting – try again in a moment.");
  };
  return (
    <div className="space-y-4 pt-4">
      <motion.div initial={reduce ? false : { scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
        className={`rounded-2xl border-2 p-4 flex items-center gap-3 ${ok ? "bg-emerald-950/80 border-emerald-400" : "bg-rose-950/70 border-rose-400"}`} role="status" data-testid="reveal-result-banner">
        {ok ? <CheckCircle2 className="w-9 h-9 text-emerald-300 shrink-0" aria-hidden="true" /> : <XCircle className="w-9 h-9 text-rose-300 shrink-0" aria-hidden="true" />}
        <div className="flex-1">
          <p className="font-display font-bold text-xl text-white" data-testid="reveal-result-label">{ok ? "CORRECT!" : mine ? "INCORRECT" : "NO ANSWER"}</p>
          {ok && mine.breakdown && (
            <p className="text-xs text-emerald-200">100 base{mine.breakdown.speed ? ` + ${mine.breakdown.speed} speed` : ""}{mine.breakdown.streak ? ` + ${mine.breakdown.streak} streak` : ""}{mine.breakdown.boost ? ` + ${mine.breakdown.boost} Coin Boost` : ""}</p>
          )}
          {ok && !mine.correct && <p className="text-xs text-amber-200" data-testid="reveal-second-chance-note">Correct on your Second Chance. Your learning score records your first answer.</p>}
          {!ok && <p className="text-xs text-rose-200">{mine ? (mine.shielded ? "Streak Shield used – your streak is safe." : "Streak reset – you'll get the next one.") : "Time ran out before you answered."}</p>}
        </div>
        {ok && <motion.span initial={reduce ? false : { y: 10, scale: 0.6 }} animate={{ y: 0, scale: 1 }} transition={{ type: "spring", stiffness: 300 }} className="font-num font-black text-2xl text-yellow-300" data-testid="reveal-coins-earned">+{mine.coins}</motion.span>}
      </motion.div>
      <QuestionCard q={q} d={{ ...d, timer: 0, phase: "reveal" }} />
      {d.me.boost_offer && <BoostPicker onChoose={choose} />}
      {nextBoost && <div data-testid="boost-ready"><BoostBadge kind={nextBoost} testId="boost-ready-badge" next /><p className="text-[11px] text-slate-400 mt-1">Ready for your next question.</p></div>}
      <div className="grid gap-3">
        {q.options.map((o, i) => (
          <AnswerOption key={i} index={i} text={o} testId={`reveal-option-${"abcd"[i]}`} disabled
            state={i === q.correct_index ? "correct" : mine?.choice === i ? "wrong" : "faded"} />
        ))}
      </div>
      <div className="rounded-2xl bg-indigo-950/60 border border-indigo-500/40 p-4 flex gap-3" data-testid="reveal-explanation">
        <Lightbulb className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" aria-hidden="true" />
        <p className="text-sm text-slate-200">{q.explanation}</p>
      </div>
    </div>
  );
};

const LeaderboardView = ({ d, send }) => (
  <div className="pt-6 space-y-4 emp-rise" data-testid="player-leaderboard-view">
    <h1 className="font-display font-black text-2xl text-white text-center">Standings</h1>
    {d.me.boost_offer && <BoostPicker onChoose={(k) => send({ type: "boost", kind: k })} />}
    {d.me.active_boost && d.me.active_boost.q_index === d.q_index + 1 && <BoostBadge kind={d.me.active_boost.kind} testId="boost-ready-badge" next />}
    <Leaderboard rows={d.leaderboard} />
    <p className="text-center text-sm text-slate-400">{d.timer ? "Next question coming up…" : "Waiting for your trainer to continue…"}</p>
  </div>
);

export default function Play() {
  const { code: raw } = useParams();
  const code = raw.toUpperCase();
  const nav = useNavigate();
  const player = getPlayer(code);
  const { state: d, status, fatal, lastError, send } = useRoomSocket(code, { role: "player", token: player?.token });

  useEffect(() => { if (!player) nav(`/join/${code}`, { replace: true }); }, [player, code, nav]);
  useEffect(() => {
    if (!fatal) return;
    if (fatal.code === "not_joined") clearPlayer(code);
    toast.error(fatal.message);
    nav(`/join/${code}`, { replace: true });
  }, [fatal, code, nav]);
  useEffect(() => { if (lastError) toast.error(lastError.message); }, [lastError]);

  if (!d) return <div className="min-h-screen grid place-items-center"><Loader2 className="w-7 h-7 animate-spin text-slate-400" aria-label="Loading game" /></div>;

  return (
    <div className="min-h-screen flex flex-col overflow-x-clip" data-testid="player-screen" data-phase={d.phase}>
      <PlayerHeader d={d} coins={d.me.coins} status={status} />
      {d.paused && (
        <div className="bg-amber-400 text-slate-950 px-4 py-2.5 text-center font-bold text-sm inline-flex items-center justify-center gap-2" role="status" data-testid="player-paused-banner">
          <PauseCircle className="w-5 h-5" aria-hidden="true" /> Game paused by your trainer – your answers are safe
        </div>
      )}
      {status === "reconnecting" && <p className="text-center text-amber-200 text-sm py-2 bg-amber-500/10" role="status">Connection lost – reconnecting… your progress is saved.</p>}
      <main className="flex-1 max-w-md w-full mx-auto px-4 pb-10">
        {d.phase === "lobby" && <Lobby d={d} />}
        {d.phase === "question" && d.question && <QuestionView d={d} send={send} lastError={lastError} />}
        {d.phase === "reveal" && d.question && <RevealView d={d} send={send} />}
        {d.phase === "leaderboard" && <LeaderboardView d={d} send={send} />}
        {d.phase === "finished" && <div className="pt-6"><MyResults code={code} leaderboard={d.leaderboard} /></div>}
      </main>
    </div>
  );
}
