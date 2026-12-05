import { useEffect, useState } from "react";
import { Trophy, CheckCircle2, XCircle, MinusCircle, Target, Coins, Medal, BookOpen, ChevronDown } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { publicApi, playerHeaders, formatError } from "@/lib/api";
import { Leaderboard } from "@/components/game/Leaderboard";
import { OfficialLogo } from "@/components/game/Brand";

export const WinnerBanner = ({ leaderboard, testId = "winner-banner" }) => {
  const reduce = useReducedMotion();
  const winners = leaderboard.filter((r) => r.rank === 1);
  if (!winners.length) return null;
  return (
    <motion.div initial={reduce ? false : { scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 200, damping: 16 }}
      className="relative overflow-hidden rounded-3xl border-2 border-amber-400/70 bg-gradient-to-br from-amber-500/25 via-indigo-900/40 to-slate-900 p-6 text-center" data-testid={testId}>
      <Trophy className="w-12 h-12 mx-auto text-amber-300" aria-hidden="true" />
      <p className="mt-3 text-xs font-bold uppercase tracking-[0.25em] text-amber-200">{winners.length > 1 ? "Joint winners" : "Coin champion"}</p>
      <p className="mt-2 font-display font-black text-3xl sm:text-4xl text-white break-words" data-testid="winner-nickname">{winners.map((w) => w.nickname).join(" & ")}</p>
      <p className="mt-2 font-num font-bold text-yellow-300">{winners[0].coins.toLocaleString("en-GB")} coins</p>
    </motion.div>
  );
};

const Stat = ({ icon: Icon, label, value, tone = "text-white", testId }) => (
  <div className="rounded-xl bg-slate-800/70 border border-slate-700/60 p-3">
    <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400"><Icon className="w-3.5 h-3.5" aria-hidden="true" />{label}</span>
    <span className={`mt-1 block font-num font-extrabold text-2xl ${tone}`} data-testid={testId}>{value}</span>
  </div>
);

export const MyResults = ({ code, leaderboard }) => {
  const [res, setRes] = useState(null);
  const [err, setErr] = useState("");
  const [open, setOpen] = useState(false);

  useEffect(() => {
    publicApi.get(`/rooms/${code}/my-results`, { headers: playerHeaders(code) }).then((r) => setRes(r.data)).catch((e) => setErr(formatError(e)));
  }, [code]);

  return (
    <div className="space-y-5 emp-rise">
      <div className="flex justify-center"><OfficialLogo className="h-28 sm:h-32" testId="results-logo" eager /></div>
      <WinnerBanner leaderboard={leaderboard} />
      {err && <p className="text-rose-300 text-sm">{err}</p>}
      {res && (
        <section className="rounded-2xl bg-slate-900/80 border border-slate-800 p-4 sm:p-5" data-testid="my-results-panel" aria-label="Your private results">
          <div className="flex items-center justify-between">
            <h2 className="text-base md:text-lg font-bold text-white">Your results</h2>
            <span className="text-[11px] text-slate-500">Only you can see this</span>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <Stat icon={Medal} label="Position" value={`${res.position} / ${res.total_players}`} tone="text-amber-300" testId="my-results-position" />
            <Stat icon={Coins} label="Coins" value={res.coins.toLocaleString("en-GB")} tone="text-yellow-300" testId="my-results-coins" />
            <Stat icon={Target} label="Accuracy" value={`${res.accuracy}%`} tone="text-cyan-300" testId="my-results-accuracy" />
            <Stat icon={BookOpen} label="Answered" value={`${res.answered} / ${res.questions_played}`} testId="my-results-answered" />
            <Stat icon={CheckCircle2} label="Correct" value={res.correct} tone="text-emerald-300" testId="my-results-correct" />
            <Stat icon={XCircle} label="Incorrect" value={res.incorrect} tone="text-rose-300" testId="my-results-incorrect" />
          </div>
          {res.unanswered > 0 && <p className="mt-3 text-xs text-slate-400 inline-flex items-center gap-1"><MinusCircle className="w-3.5 h-3.5" aria-hidden="true" />{res.unanswered} not answered in time</p>}
          <p className="mt-3 text-xs text-slate-500">Accuracy = correct answers out of questions played. Wildcard coins never affect it.</p>
          {res.review.length > 0 ? (
            <>
              <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="mt-4 w-full flex items-center justify-between rounded-xl bg-indigo-600 hover:bg-indigo-500 px-4 py-3 font-bold text-white" data-testid="results-review-incorrect-questions-button">
                Review questions to revisit ({res.review.length}) <ChevronDown className={`w-5 h-5 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
              </button>
              {open && (
                <ol className="mt-4 space-y-3" data-testid="results-review-list">
                  {res.review.map((r, i) => (
                    <li key={i} className="rounded-xl bg-slate-800/60 border border-slate-700/60 p-4">
                      <p className="font-semibold text-white">{r.question}</p>
                      <p className="mt-2 text-sm text-rose-200 flex gap-1.5"><XCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />Your answer: {r.your_answer || "No answer"}</p>
                      <p className="mt-1 text-sm text-emerald-200 flex gap-1.5"><CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />Correct answer: {r.correct_answer}</p>
                      <p className="mt-2 text-sm text-slate-300">{r.explanation}</p>
                    </li>
                  ))}
                </ol>
              )}
            </>
          ) : (
            <p className="mt-4 text-sm text-emerald-200" data-testid="results-perfect">Brilliant – you answered every question correctly!</p>
          )}
        </section>
      )}
      <Leaderboard rows={leaderboard} title="Final leaderboard" testId="final-leaderboard" />
    </div>
  );
};
