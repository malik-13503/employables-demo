import { useState } from "react";
import { Zap, Lightbulb, RotateCcw, Shield, Coins, Loader2 } from "lucide-react";

export const BOOST_INFO = {
  hint: { Icon: Lightbulb, label: "Hint", desc: "Remove one wrong option on the next question", now: "one wrong option has been removed" },
  second_chance: { Icon: RotateCcw, label: "Second Chance", desc: "One retry if your first answer is wrong", now: "if your first answer is wrong, you get one retry" },
  shield: { Icon: Shield, label: "Streak Shield", desc: "Keep your streak if you get the next one wrong", now: "your streak is safe even if this one is wrong" },
  coins: { Icon: Coins, label: "Coin Boost", desc: "+100 extra coins for your next correct answer", now: "+100 extra coins if you get this one right" },
};

export const MomentumMeter = ({ value = 0, compact = false, testId = "momentum-meter" }) => (
  <span className="inline-flex items-center gap-1" role="img" aria-label={`Momentum ${value} of 3`} data-testid={testId} data-value={value}>
    <Zap className={`w-3.5 h-3.5 ${value ? "text-cyan-300" : "text-slate-500"}`} aria-hidden="true" />
    {[0, 1, 2].map((i) => (
      <span key={i} className={`${compact ? "w-2.5 h-2.5" : "w-6 h-2.5"} rounded-full border transition-colors duration-300 ${i < value ? "bg-cyan-400 border-cyan-300 shadow-[0_0_8px_rgba(34,211,238,0.6)]" : "bg-slate-800 border-slate-600"}`} />
    ))}
  </span>
);

export const BoostBadge = ({ kind, testId = "active-boost-badge", next = false }) => {
  const b = BOOST_INFO[kind];
  if (!b) return null;
  return (
    <div className="rounded-xl border border-cyan-400/50 bg-cyan-500/10 px-3 py-2 flex items-center gap-2 text-sm text-cyan-100" data-testid={testId}>
      <b.Icon className="w-4 h-4 text-cyan-300 shrink-0" aria-hidden="true" />
      <span><span className="font-bold">{next ? `${b.label} ready:` : `${b.label} active:`}</span> {next ? b.desc.toLowerCase() : b.now}</span>
    </div>
  );
};

export const BoostPicker = ({ onChoose }) => {
  const [busy, setBusy] = useState(null);
  const choose = async (k) => { setBusy(k); await onChoose(k); setBusy(null); };
  return (
    <section className="rounded-2xl border-2 border-cyan-400/60 bg-gradient-to-br from-cyan-950/70 to-slate-900 p-4 emp-rise" data-testid="boost-picker" aria-label="Choose a Momentum Boost">
      <p className="flex items-center gap-2 font-display font-bold text-white"><Zap className="w-5 h-5 text-cyan-300" aria-hidden="true" />Momentum Boost earned!</p>
      <p className="text-xs text-slate-300 mt-1">Three in a row. Choose one for your next question before it starts, or it expires.</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {Object.entries(BOOST_INFO).map(([k, b]) => (
          <button key={k} type="button" onClick={() => choose(k)} disabled={!!busy}
            className="text-left rounded-xl border border-slate-600 bg-slate-900/80 hover:border-cyan-300 active:scale-[0.97] transition-[transform,border-color] p-3 min-h-[76px] disabled:opacity-50" data-testid={`boost-option-${k}`}>
            <span className="flex items-center gap-1.5 font-bold text-white text-sm">{busy === k ? <Loader2 className="w-4 h-4 animate-spin" /> : <b.Icon className="w-4 h-4 text-cyan-300" aria-hidden="true" />}{b.label}</span>
            <span className="block text-[11px] text-slate-400 mt-1 leading-snug">{b.desc}</span>
          </button>
        ))}
      </div>
    </section>
  );
};
