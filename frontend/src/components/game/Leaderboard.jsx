import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { Crown, Medal, Flame, Coins } from "lucide-react";
import { AnimatedNumber } from "@/components/game/AnimatedNumber";

const RankBadge = ({ rank }) => {
  if (rank === 1) return <span className="w-9 h-9 rounded-xl bg-amber-400 text-slate-950 grid place-items-center" aria-label="1st place"><Crown className="w-5 h-5" aria-hidden="true" /></span>;
  if (rank <= 3) return <span className={`w-9 h-9 rounded-xl grid place-items-center ${rank === 2 ? "bg-slate-300 text-slate-900" : "bg-orange-400 text-slate-950"}`} aria-label={`${rank} place`}><Medal className="w-5 h-5" aria-hidden="true" /></span>;
  return <span className="w-9 h-9 rounded-xl bg-slate-800 text-slate-200 grid place-items-center font-num font-bold">{rank}</span>;
};

function useDeltas(rows) {
  const prev = useRef({});
  const [deltas, setDeltas] = useState({});
  useEffect(() => {
    const next = {};
    rows.forEach((r) => {
      const before = prev.current[r.nickname];
      if (before !== undefined && before !== r.coins) next[r.nickname] = r.coins - before;
    });
    prev.current = Object.fromEntries(rows.map((r) => [r.nickname, r.coins]));
    if (Object.keys(next).length) {
      setDeltas(next);
      const id = setTimeout(() => setDeltas({}), 2200);
      return () => clearTimeout(id);
    }
    return undefined;
  }, [rows]);
  return deltas;
}

export const Leaderboard = ({ rows = [], limit, title = "Live leaderboard", testId = "live-leaderboard-container" }) => {
  const reduce = useReducedMotion();
  const deltas = useDeltas(rows);
  const shown = limit ? rows.slice(0, limit) : rows;
  return (
    <section className="rounded-2xl bg-slate-900/80 border border-slate-800 p-4 sm:p-5" data-testid={testId} aria-label={title}>
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-slate-400">{title}</h3>
        <span className="text-[11px] text-slate-500 inline-flex items-center gap-1"><Coins className="w-3.5 h-3.5" aria-hidden="true" /> virtual coins</span>
      </div>
      {shown.length === 0 && <p className="text-sm text-slate-500 py-4 text-center">No players yet.</p>}
      <ol className="space-y-2">
        <AnimatePresence initial={false}>
          {shown.map((r) => {
            const d = deltas[r.nickname];
            return (
              <motion.li key={r.nickname} layout={!reduce} initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
                className={`relative flex items-center gap-3 rounded-xl px-3 py-2.5 border ${r.is_me ? "bg-indigo-600/25 border-indigo-400/60" : "bg-slate-800/60 border-slate-700/50"}`}
                data-testid={`leaderboard-row-${r.rank}`}>
                <RankBadge rank={r.rank} />
                <span className="flex-1 min-w-0 font-semibold text-white truncate">
                  {r.nickname}{r.is_me && <span className="ml-2 text-[10px] font-bold uppercase tracking-wider text-indigo-200 bg-indigo-500/30 rounded px-1.5 py-0.5">You</span>}
                </span>
                {r.streak >= 2 && (
                  <span className="hidden sm:inline-flex items-center gap-1 text-xs font-bold text-amber-300 bg-amber-500/15 border border-amber-500/30 rounded-full px-2 py-0.5" aria-label={`${r.streak} answer streak`}>
                    <Flame className="w-3.5 h-3.5" aria-hidden="true" />{r.streak}
                  </span>
                )}
                <AnimatePresence>
                  {d ? (
                    <motion.span key={`${r.nickname}-${d}`} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                      className={`font-num text-sm font-extrabold ${d > 0 ? "text-emerald-300" : "text-rose-300"}`} data-testid={`leaderboard-delta-${r.rank}`}>
                      {d > 0 ? `+${d}` : `−${Math.abs(d)}`}
                    </motion.span>
                  ) : null}
                </AnimatePresence>
                <AnimatedNumber value={r.coins} className="font-extrabold text-yellow-300 min-w-[3.5rem] text-right" testId={`leaderboard-coins-${r.rank}`} />
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ol>
    </section>
  );
};
