import { Triangle, Diamond, Circle, Square, Check, X } from "lucide-react";

// Each answer has a colour, a shape AND a letter, so nobody has to rely on colour alone.
export const OPTIONS = [
  { letter: "A", Icon: Triangle, shape: "triangle", bg: "bg-optA", border: "border-optA", text: "text-optA" },
  { letter: "B", Icon: Diamond, shape: "diamond", bg: "bg-optB", border: "border-optB", text: "text-optB" },
  { letter: "C", Icon: Circle, shape: "circle", bg: "bg-optC", border: "border-optC", text: "text-optC" },
  { letter: "D", Icon: Square, shape: "square", bg: "bg-optD", border: "border-optD", text: "text-optD" },
];

export const OptionBadge = ({ index, className = "w-14 h-14", big = false }) => {
  const o = OPTIONS[index];
  return (
    <span className={`shrink-0 rounded-2xl ${o.bg} text-white grid place-items-center ${className}`} aria-hidden="true">
      <span className="flex flex-col items-center leading-none">
        <span className={`font-bold ${big ? "text-[1.9rem]" : "text-[1.35rem]"}`}>{o.letter}</span>
        <o.Icon className={`${big ? "w-5 h-5" : "w-4 h-4"} mt-0.5 fill-current opacity-90`} />
      </span>
    </span>
  );
};

/**
 * One answer on a phone.
 * state: idle | chosen (picked, not yet confirmed) | sent (confirmed) | other (someone else's pick is locked) |
 *        correct | wrong | muted | removed
 */
export const AnswerButton = ({ index, text, state = "idle", onClick, disabled, testId }) => {
  const o = OPTIONS[index];
  const look = {
    idle: "bg-white border-line hover:bg-brand-tint hover:border-brand",
    chosen: `bg-brand-tint border-brand ring-4 ring-brand/30`,
    sent: "bg-brand-tint border-brand",
    other: "bg-white border-line-soft opacity-60",
    correct: "bg-good-tint border-good ring-4 ring-good/25",
    wrong: "bg-bad-tint border-bad",
    muted: "bg-white border-line-soft opacity-60",
  }[state] || "";
  const tag = {
    chosen: ["Your choice", "bg-brand text-white", Check],
    sent: ["Your answer", "bg-brand text-white", Check],
    correct: ["Right answer", "bg-good text-white", Check],
    wrong: ["Your answer", "bg-bad text-white", X],
  }[state];
  const TagIcon = tag?.[2];
  const spoken = { chosen: "selected", sent: "your answer", correct: "the right answer", wrong: "your answer, not right" }[state];
  return (
    <button type="button" onClick={onClick} disabled={disabled} data-testid={testId} data-state={state}
      aria-pressed={state === "chosen" || state === "sent"} aria-label={`${o.letter}: ${text}${spoken ? ` – ${spoken}` : ""}`}
      className={`w-full min-w-0 text-left rounded-3xl border-[3px] p-3 pr-4 flex items-center gap-4 min-h-[5rem] transition-[background-color,border-color,box-shadow] duration-150 disabled:cursor-default ${look}`}>
      <OptionBadge index={index} />
      <span className="flex-1 min-w-0">
        <span className="block text-[1.3rem] leading-snug font-bold text-ink break-words">{text}</span>
        {tag && (
          <span className={`mt-2 inline-flex items-center gap-1 rounded-full px-3 py-1 text-[0.95rem] font-bold ${tag[1]}`}>
            <TagIcon className="w-4 h-4" aria-hidden="true" />{tag[0]}
          </span>
        )}
      </span>
    </button>
  );
};

/** One answer on the big host screen. Shows how many people chose it once the answer is revealed. */
export const AnswerTile = ({ index, text, reveal, correct, count, total, testId }) => {
  const dim = reveal && !correct;
  return (
    <div data-testid={testId} className={`relative overflow-hidden rounded-3xl border-[3px] px-4 py-3 short:py-2 flex items-center gap-4 xl:gap-5 min-h-[5.5rem] short:min-h-[4.5rem] transition-opacity duration-300 ${reveal && correct ? "bg-good-tint border-good ring-8 ring-good/20" : "bg-white border-line-soft"} ${dim ? "opacity-55" : ""}`}>
      {reveal && (
        <div className={`absolute inset-y-0 left-0 ${correct ? "bg-good/15" : "bg-ink/5"} transition-[width] duration-700`} style={{ width: `${total ? (count / total) * 100 : 0}%` }} aria-hidden="true" />
      )}
      <OptionBadge index={index} className="w-[4.5rem] h-[4.5rem] short:w-16 short:h-16 relative" big />
      <span className="relative flex-1 min-w-0 font-bold text-ink leading-snug text-[clamp(1.15rem,min(1.9vw,3.1vh),2.2rem)]">{text}</span>
      {reveal && (
        <span className="relative shrink-0 text-right">
          {correct && <span className="flex items-center gap-1 justify-end rounded-full bg-good text-white px-3 py-1 text-[0.95rem] font-bold mb-1 whitespace-nowrap"><Check className="w-5 h-5" aria-hidden="true" />Right answer</span>}
          <span className="block font-bold text-[clamp(1.15rem,min(1.5vw,2.6vh),1.6rem)] tabular whitespace-nowrap" data-testid={`${testId}-count`}>{count} {count === 1 ? "person" : "people"}</span>
        </span>
      )}
    </div>
  );
};

export const TopicChip = ({ children }) => (
  <span className="inline-flex items-center rounded-full bg-sun-tint border-2 border-sun px-3 py-1 text-[0.95rem] font-bold text-ink">{children}</span>
);
