import { useEffect, useState } from "react";
import { Lightbulb, RotateCcw, Shield, Star, Gift, Trophy, Medal, Flame, ChevronDown, CheckCircle2, XCircle, MinusCircle, Loader2, Clock } from "lucide-react";
import { api, getPlayer, ordinal, plural } from "@/lib/api";
import { useCountdown } from "@/lib/live";
import { Notice } from "@/components/ui";

// ---------------------------------------------------------------- bonus rewards (3 right in a row)
export const REWARDS = {
  hint: { Icon: Lightbulb, title: "Hint", choose: "We'll take away one wrong answer.", ready: "One wrong answer will be taken away.", now: "Your hint has taken away one wrong answer." },
  second_chance: { Icon: RotateCcw, title: "Second try", choose: "If your answer is wrong, you can try again.", ready: "If your answer is wrong, you can try again.", now: "If your first answer is wrong, you can try again." },
  shield: { Icon: Shield, title: "Keep your run", choose: "Your run of right answers is safe, even if you get it wrong.", ready: "Your run of right answers is protected.", now: "Your run of right answers is protected for this question." },
  coins: { Icon: Star, title: "Extra points", choose: "Get 100 extra points if you get it right.", ready: "You'll get 100 extra points if you get it right.", now: "You'll get 100 extra points if you get this one right." },
};

export const RewardChooser = ({ onChoose }) => {
  const [busy, setBusy] = useState(null);
  return (
    <section className="rounded-3xl border-[3px] border-sun bg-sun-tint p-5 pop" aria-labelledby="reward-title" data-testid="reward-chooser">
      <p id="reward-title" className="flex items-center gap-3 font-bold text-[1.45rem] leading-tight"><Gift className="w-9 h-9 text-warn shrink-0" aria-hidden="true" />Bonus reward – 3 right in a row!</p>
      <p className="mt-2 text-[1.1rem]">Choose one to help you with the next question:</p>
      <div className="mt-4 grid gap-3">
        {Object.entries(REWARDS).map(([k, r]) => (
          <button key={k} type="button" disabled={!!busy} onClick={() => { setBusy(k); onChoose(k); }} data-testid={`reward-${k}`}
            className="w-full text-left rounded-2xl border-2 border-line bg-white hover:border-brand hover:bg-brand-tint p-4 flex items-center gap-4 min-h-[4.5rem] disabled:opacity-60">
            {busy === k ? <Loader2 className="w-8 h-8 animate-spin text-brand shrink-0" aria-hidden="true" /> : <r.Icon className="w-8 h-8 text-brand shrink-0" aria-hidden="true" />}
            <span><span className="block font-bold text-[1.25rem]">{r.title}</span><span className="block text-[1.05rem] text-ink-soft">{r.choose}</span></span>
          </button>
        ))}
      </div>
    </section>
  );
};

export const RewardNote = ({ kind, when = "ready", testId = "reward-note" }) => {
  const r = REWARDS[kind];
  if (!r) return null;
  return (
    <div className="rounded-2xl border-2 border-sun bg-sun-tint px-4 py-3 flex items-center gap-3" data-testid={testId} role="status">
      <r.Icon className="w-7 h-7 text-warn shrink-0" aria-hidden="true" />
      <p className="text-[1.1rem]"><span className="font-bold">{r.title}{when === "ready" ? " ready for the next question" : ""}:</span> {when === "ready" ? r.ready : r.now}</p>
    </div>
  );
};

/** "100 for the right answer + 25 for 2 in a row" – how the points were earned, in plain words. */
export const pointsInWords = (a, streak) => {
  if (!a?.breakdown) return "";
  const parts = ["100 for the right answer"];
  if (a.breakdown.speed) parts.push(`${a.breakdown.speed} for answering quickly`);
  if (a.breakdown.streak) parts.push(`${a.breakdown.streak} for ${streak} in a row`);
  if (a.breakdown.boost) parts.push(`${a.breakdown.boost} extra points reward`);
  return parts.join(" + ");
};

// ---------------------------------------------------------------- scores
const MEDAL = ["text-[#B7860B]", "text-[#6B7280]", "text-[#A0522D]"];

export const ScoreList = ({ rows, limit = 5, big = false, testId = "score-list" }) => {
  const me = rows.find((r) => r.is_me);
  const top = rows.slice(0, limit);
  const showMe = me && !top.includes(me);
  const rank = (r) => (r.rank <= 3 ? <Medal className={`${big ? "w-9 h-9" : "w-8 h-8"} ${MEDAL[r.rank - 1]}`} aria-label={`${ordinal(r.rank)} place`} /> : ordinal(r.rank));
  const name = (r) => `${r.nickname}${r.is_me ? " (you)" : ""}`;
  const look = (r) => (r.is_me ? "bg-brand-tint ring-2 ring-brand" : "bg-white border border-line-soft");
  // Big screen: one row per player. Phone: the name gets its own line, so long names and large text never squeeze it.
  const Row = ({ r }) => (big ? (
    <li className={`flex items-center gap-4 rounded-2xl px-4 py-4 ${look(r)}`} data-testid="score-row">
      <span className="w-16 shrink-0 font-bold text-[1.8rem] tabular flex items-center">{rank(r)}</span>
      <span className="flex-1 min-w-0 truncate font-bold text-[clamp(1.4rem,2.2vw,2.3rem)]">{name(r)}</span>
      {r.streak >= 2 && <span className="inline-flex items-center gap-1 text-warn font-bold text-[1.05rem]"><Flame className="w-5 h-5" aria-hidden="true" />{r.streak} in a row</span>}
      <span className="font-bold tabular text-[clamp(1.4rem,2.2vw,2.3rem)] whitespace-nowrap">{r.coins.toLocaleString("en-GB")} <span className="text-[0.75em] font-normal text-ink-soft">pts</span></span>
    </li>
  ) : (
    <li className={`flex items-center gap-3 rounded-2xl px-4 py-3 ${look(r)}`} data-testid="score-row">
      <span className="min-w-[2.75rem] shrink-0 font-bold text-[1.3rem] tabular flex items-center">{rank(r)}</span>
      <span className="flex-1 min-w-0">
        <span className="block font-bold text-[1.25rem] leading-snug break-words">{name(r)}</span>
        <span className="flex flex-wrap items-center gap-x-3 text-[1.1rem]">
          <span><span className="font-bold tabular">{r.coins.toLocaleString("en-GB")}</span> points</span>
          {r.streak >= 2 && <span className="inline-flex items-center gap-1 text-warn font-bold"><Flame className="w-5 h-5" aria-hidden="true" />{r.streak} in a row</span>}
        </span>
      </span>
    </li>
  ));
  return (
    <ol className="space-y-2" data-testid={testId} aria-label="Scores">
      {top.map((r) => <Row key={r.nickname} r={r} />)}
      {showMe && <><li aria-hidden="true" className="text-center text-ink-soft text-[1.3rem] leading-none">⋯</li><Row r={me} /></>}
    </ol>
  );
};

export const Podium = ({ rows }) => {
  const top = rows.filter((r) => r.rank <= 3).slice(0, 3);
  if (!top.length) return null;
  const order = top.length === 3 ? [top[1], top[0], top[2]] : top;
  const height = { 1: "min-h-[11rem]", 2: "min-h-[8.5rem]", 3: "min-h-[7rem]" };
  return (
    <div className="flex items-end justify-center gap-4" data-testid="podium">
      {order.map((r) => (
        <div key={r.nickname} className="flex-1 max-w-[18rem] text-center pop">
          <p className="font-bold text-[clamp(1.3rem,2vw,2rem)] truncate px-2">{r.nickname}</p>
          <p className="text-ink-soft text-[1.2rem] tabular">{r.coins.toLocaleString("en-GB")} points</p>
          <div className={`mt-2 rounded-t-3xl ${r.rank === 1 ? "bg-sun" : r.rank === 2 ? "bg-[#D6DAE1]" : "bg-[#E9C9A8]"} ${height[r.rank]} grid place-items-center`}>
            <span className="flex flex-col items-center">
              {r.rank === 1 ? <Trophy className="w-12 h-12 text-ink" aria-hidden="true" /> : <Medal className="w-10 h-10 text-ink" aria-hidden="true" />}
              <span className="font-bold text-[1.6rem]">{ordinal(r.rank)}</span>
            </span>
          </div>
        </div>
      ))}
    </div>
  );
};

// ---------------------------------------------------------------- calm countdown
export const Countdown = ({ remainingMs, durationMs, paused, size = "md", testId = "countdown" }) => {
  const left = useCountdown(remainingMs, paused);
  if (left == null || !durationMs) return null;
  const secs = Math.ceil(left / 1000);
  const frac = Math.max(0, Math.min(1, left / durationMs));
  const low = secs <= 5;
  const r = 44, c = 2 * Math.PI * r;
  const dim = size === "lg" ? "w-36 h-36" : "w-24 h-24";
  return (
    <div className={`relative ${dim} shrink-0`} role="timer" aria-label={`${secs} seconds left`} data-testid={testId}>
      <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90" aria-hidden="true">
        <circle cx="50" cy="50" r={r} fill="white" stroke="#DDD6C9" strokeWidth="10" />
        <circle cx="50" cy="50" r={r} fill="none" stroke={low ? "#B45309" : "#1E4FD8"} strokeWidth="10" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - frac)} style={{ transition: "stroke-dashoffset 0.25s linear" }} />
      </svg>
      <span className="absolute inset-0 grid place-items-center">
        <span className="flex flex-col items-center leading-none">
          <span className={`font-bold tabular ${size === "lg" ? "text-[2.6rem]" : "text-[1.8rem]"}`}>{secs}</span>
          <span className="text-[0.85rem] text-ink-soft">{paused ? "paused" : "seconds"}</span>
        </span>
      </span>
    </div>
  );
};

export const NoTimeLimit = () => (
  <span className="inline-flex items-center gap-2 text-ink-soft text-[1.05rem]"><Clock className="w-5 h-5" aria-hidden="true" />No time limit – take your time</span>
);

// ---------------------------------------------------------------- end of game, on the player's phone
const encouragement = (pct) =>
  pct >= 80 ? "Excellent – you really know your stuff!" : pct >= 60 ? "Well done – a really good score." : pct >= 40 ? "Good effort – you've learned some useful things today." : "Thank you for taking part – every question is a chance to learn.";

export const ReviewList = ({ items, testId = "review-list" }) => (
  <ol className="space-y-3" data-testid={testId}>
    {items.map((it, i) => (
      <li key={i} className="card p-5">
        <p className="font-bold text-[1.2rem] leading-snug">{it.question}</p>
        {it.your_answer ? <p className="mt-3 flex gap-2 text-[1.1rem]"><XCircle className="w-6 h-6 text-bad shrink-0" aria-hidden="true" /><span><span className="font-bold">You said:</span> {it.your_answer}</span></p>
          : <p className="mt-3 flex gap-2 text-[1.1rem]"><MinusCircle className="w-6 h-6 text-ink-soft shrink-0" aria-hidden="true" />No answer given</p>}
        <p className="mt-2 flex gap-2 text-[1.1rem]"><CheckCircle2 className="w-6 h-6 text-good shrink-0" aria-hidden="true" /><span><span className="font-bold">Right answer:</span> {it.correct_answer}</span></p>
        <p className="mt-3 rounded-2xl bg-brand-tint px-4 py-3 text-[1.1rem]"><span className="font-bold">Why: </span>{it.explanation}</p>
      </li>
    ))}
  </ol>
);

export const MyResults = ({ code, round }) => {
  const [res, setRes] = useState(null);
  const [err, setErr] = useState("");
  const [open, setOpen] = useState(false);
  useEffect(() => {
    api(`/rooms/${code}/my-results`, { headers: { "X-Player-Token": getPlayer(code)?.token || "" } }).then(setRes).catch((e) => setErr(e.message));
  }, [code, round]);
  if (err) return <Notice tone="bad">{err}</Notice>;
  if (!res) return <p className="text-center text-ink-soft text-[1.15rem] py-10" role="status">Adding up your score…</p>;
  const nick = getPlayer(code)?.nickname;
  return (
    <div className="space-y-5 rise" data-testid="my-results">
      <div className="card p-6 text-center">
        <Trophy className="w-14 h-14 mx-auto text-sun" aria-hidden="true" />
        <h1 className="mt-2 font-bold text-[1.8rem] leading-tight">Thank you for playing{nick ? `, ${nick}` : ""}!</h1>
        <p className="mt-4 text-[1.35rem]">You got</p>
        <p className="font-bold text-[3rem] leading-none tabular" data-testid="my-results-score">{res.correct} out of {res.questions_played}</p>
        <p className="text-[1.35rem]">right</p>
        <p className="mt-4 text-[1.15rem] text-ink-soft">{encouragement(res.accuracy)}</p>
        <div className="mt-5 grid grid-cols-2 gap-3 text-left">
          <div className="rounded-2xl bg-paper border border-line-soft p-4"><p className="text-ink-soft text-[1rem]">Your points</p><p className="font-bold text-[1.6rem] tabular" data-testid="my-results-points">{res.coins.toLocaleString("en-GB")}</p></div>
          <div className="rounded-2xl bg-paper border border-line-soft p-4"><p className="text-ink-soft text-[1rem]">You came</p><p className="font-bold text-[1.6rem]" data-testid="my-results-position">{ordinal(res.position)} <span className="text-[1rem] font-normal text-ink-soft">of {res.total_players}</span></p></div>
        </div>
      </div>
      {res.review.length > 0 ? (
        <div>
          <button type="button" className="btn-secondary w-full justify-between" onClick={() => setOpen((o) => !o)} aria-expanded={open} data-testid="review-toggle">
            Look again at the {plural(res.review.length, "question", "questions")} you missed
            <ChevronDown className={`w-7 h-7 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
          </button>
          {open && <div className="mt-3"><ReviewList items={res.review} /></div>}
        </div>
      ) : <Notice tone="good" title="A perfect score!">You got every question right.</Notice>}
    </div>
  );
};
