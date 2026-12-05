import { Triangle, Diamond, Circle, Square, Check, X } from "lucide-react";

export const OPTION_STYLES = [
  { letter: "A", Icon: Triangle, name: "Triangle", bg: "bg-rose-600", ring: "ring-rose-300", soft: "bg-rose-600/20 border-rose-500/40" },
  { letter: "B", Icon: Diamond, name: "Diamond", bg: "bg-blue-600", ring: "ring-blue-300", soft: "bg-blue-600/20 border-blue-500/40" },
  { letter: "C", Icon: Circle, name: "Circle", bg: "bg-amber-600", ring: "ring-amber-300", soft: "bg-amber-600/20 border-amber-500/40" },
  { letter: "D", Icon: Square, name: "Square", bg: "bg-emerald-700", ring: "ring-emerald-300", soft: "bg-emerald-600/20 border-emerald-500/40" },
];

// state: idle | selected | locked-other | correct | wrong | faded
export const AnswerOption = ({ index, text, state = "idle", onClick, disabled, testId }) => {
  const s = OPTION_STYLES[index];
  const base = "relative w-full text-left rounded-2xl border-2 px-4 py-4 sm:py-5 flex items-center gap-3 min-h-[64px] transition-[transform,opacity,box-shadow,background-color] duration-200";
  const look = {
    idle: `${s.bg} border-white/10 text-white hover:brightness-110 active:scale-[0.98] shadow-lg`,
    selected: `${s.bg} border-white text-white ring-4 ${s.ring} shadow-xl`,
    "locked-other": `${s.bg} border-transparent text-white opacity-40`,
    correct: "bg-emerald-950 border-emerald-400 text-emerald-50 ring-4 ring-emerald-400/40",
    wrong: "bg-rose-950 border-rose-400 text-rose-50",
    faded: "bg-slate-900 border-slate-700 text-slate-400",
  }[state];
  return (
    <button type="button" onClick={onClick} disabled={disabled} className={`${base} ${look}`} data-testid={testId}
      aria-pressed={state === "selected"} aria-label={`Option ${s.letter} (${s.name}): ${text}`}>
      <span className="shrink-0 w-10 h-10 rounded-xl bg-black/25 grid place-items-center">
        <s.Icon className="w-5 h-5 fill-current" aria-hidden="true" />
      </span>
      <span className="flex-1 font-semibold text-base sm:text-lg leading-snug">
        <span className="font-num font-bold mr-2 opacity-80">{s.letter}</span>{text}
      </span>
      {state === "correct" && (
        <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-emerald-400 text-emerald-950 px-2.5 py-1 text-xs font-extrabold uppercase tracking-wide">
          <Check className="w-4 h-4" aria-hidden="true" /> Correct
        </span>
      )}
      {state === "wrong" && (
        <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-rose-400 text-rose-950 px-2.5 py-1 text-xs font-extrabold uppercase tracking-wide">
          <X className="w-4 h-4" aria-hidden="true" /> Your answer
        </span>
      )}
      {state === "selected" && (
        <span className="shrink-0 rounded-full bg-white text-slate-900 px-2.5 py-1 text-xs font-extrabold uppercase tracking-wide">Locked in</span>
      )}
    </button>
  );
};
