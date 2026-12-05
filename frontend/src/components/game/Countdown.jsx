import { Infinity as InfinityIcon, Pause } from "lucide-react";
import { useCountdown } from "@/lib/hooks";

const colourFor = (frac, secs) => (secs <= 5 ? "#f43f5e" : frac < 0.5 ? "#fbbf24" : "#34d399");

export const CountdownRing = ({ remainingMs, durationMs, paused, size = 120, testId = "countdown" }) => {
  const left = useCountdown(remainingMs, paused);
  if (remainingMs == null && !paused) {
    return (
      <div className="flex flex-col items-center justify-center text-slate-300" style={{ width: size, height: size }} data-testid={`${testId}-unlimited`}>
        <InfinityIcon className="w-10 h-10 text-cyan-300" aria-hidden="true" />
        <span className="text-[11px] font-bold uppercase tracking-[0.18em] mt-1 text-center">No time limit</span>
      </div>
    );
  }
  const total = durationMs || 1;
  const ms = left ?? 0;
  const frac = Math.max(0, Math.min(1, ms / total));
  const secs = Math.ceil(ms / 1000);
  const r = size / 2 - 8;
  const c = 2 * Math.PI * r;
  const colour = paused ? "#94a3b8" : colourFor(frac, secs);
  return (
    <div className="relative" style={{ width: size, height: size }} role="timer" aria-live="off" aria-label={paused ? "Countdown paused" : `${secs} seconds remaining`} data-testid={testId}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(148,163,184,0.18)" strokeWidth="8" fill="none" />
        <circle cx={size / 2} cy={size / 2} r={r} stroke={colour} strokeWidth="8" fill="none" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - frac)} style={{ transition: "stroke-dashoffset 0.1s linear, stroke 0.3s" }} />
      </svg>
      <div className={`absolute inset-0 flex flex-col items-center justify-center ${secs <= 5 && !paused ? "emp-urgent" : ""}`}>
        {paused ? <Pause className="w-6 h-6 text-slate-300 mb-0.5" aria-hidden="true" /> : null}
        <span className="font-num font-extrabold text-white" style={{ fontSize: size * 0.3 }} data-testid={`${testId}-seconds`}>{secs}</span>
        {size >= 90 && <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">{paused ? "Paused" : "seconds"}</span>}
      </div>
    </div>
  );
};

export const CountdownBar = ({ remainingMs, durationMs, paused, testId = "countdown-bar" }) => {
  const left = useCountdown(remainingMs, paused);
  if (remainingMs == null) return null;
  const frac = Math.max(0, Math.min(1, (left ?? 0) / (durationMs || 1)));
  const secs = Math.ceil((left ?? 0) / 1000);
  return (
    <div className="flex items-center gap-3" data-testid={testId}>
      <div className="h-2.5 flex-1 rounded-full bg-slate-800 overflow-hidden">
        <div className="h-full rounded-full" style={{ width: `${frac * 100}%`, background: paused ? "#94a3b8" : colourFor(frac, secs), transition: "width 0.1s linear" }} />
      </div>
      <span className="font-num font-bold text-white w-10 text-right" data-testid={`${testId}-seconds`}>{secs}s</span>
    </div>
  );
};
