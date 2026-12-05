import { Wifi, WifiOff } from "lucide-react";

export const LiveBadge = ({ status, compact = false }) => {
  const live = status === "live";
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider ${live ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-200" : "border-amber-400/50 bg-amber-500/15 text-amber-200"}`}
      role="status" aria-live="polite" data-testid="live-status" data-status={status}>
      {live ? <span className="w-2 h-2 rounded-full bg-emerald-400 emp-live-dot" aria-hidden="true" /> : status === "closed" ? <WifiOff className="w-3 h-3" aria-hidden="true" /> : <Wifi className="w-3 h-3" aria-hidden="true" />}
      {compact ? (live ? "Live" : "…") : live ? "Live" : status === "closed" ? "Closed" : "Reconnecting"}
    </span>
  );
};
