import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Loader2, Volume2, Square as StopIcon, Type, Check, WifiOff, Info, AlertTriangle, CheckCircle2 } from "lucide-react";
import { TEXT_SIZES, useTextSize, useSpeech } from "@/lib/prefs";

export const Logo = ({ className = "h-14", link = true }) => {
  const img = (
    <span className={`inline-flex shrink-0 rounded-2xl bg-white p-1 ring-1 ring-line-soft shadow-card ${className}`}>
      <img src="/logo.jpg" alt="The Employables" className="h-full w-auto object-contain" style={{ aspectRatio: "3 / 2" }} />
    </span>
  );
  return link ? <Link to="/" aria-label="The Employables – back to the start" className="inline-flex rounded-2xl">{img}</Link> : img;
};

export const Spinner = ({ label = "Loading" }) => (
  <div className="min-h-[60vh] grid place-items-center" role="status">
    <span className="inline-flex flex-col items-center gap-3 text-ink-soft text-[1.15rem]">
      <Loader2 className="w-10 h-10 animate-spin text-brand" aria-hidden="true" />{label}…
    </span>
  </div>
);

/** Big, clear message box. tone: info | good | warn | bad */
export const Notice = ({ tone = "info", title, children, className = "", testId, role }) => {
  const look = {
    info: ["bg-brand-tint border-brand text-ink", Info, "text-brand"],
    good: ["bg-good-tint border-good text-ink", CheckCircle2, "text-good"],
    warn: ["bg-warn-tint border-warn text-ink", AlertTriangle, "text-warn"],
    bad: ["bg-bad-tint border-bad text-ink", AlertTriangle, "text-bad"],
  }[tone];
  const Icon = look[1];
  return (
    <div className={`rounded-2xl border-2 px-5 py-4 flex gap-3 ${look[0]} ${className}`} role={role || (tone === "bad" ? "alert" : "status")} data-testid={testId}>
      <Icon className={`w-7 h-7 shrink-0 mt-0.5 ${look[2]}`} aria-hidden="true" />
      <div className="text-[1.1rem] leading-snug">
        {title && <p className="font-bold text-[1.2rem]">{title}</p>}
        {children}
      </div>
    </div>
  );
};

export const ConnectionBanner = ({ status }) =>
  status === "reconnecting" ? (
    <div className="bg-warn-tint border-b-2 border-warn px-4 py-3 text-center font-bold text-[1.1rem] text-ink flex items-center justify-center gap-2" role="status" data-testid="reconnecting-banner">
      <WifiOff className="w-6 h-6 text-warn" aria-hidden="true" /> Reconnecting… please keep this page open. Your place is saved.
    </div>
  ) : null;

/** Lets people make all the text bigger. The choice is remembered on this device. */
export const TextSizeButton = ({ compact = false, iconOnly = false }) => {
  const [size, setSize] = useTextSize();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const esc = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", close); document.removeEventListener("keydown", esc); };
  }, [open]);
  return (
    <div className="relative" ref={ref}>
      <button type="button" className={`btn-secondary ${compact ? "min-h-[3rem] min-w-[3rem] px-3 text-[1rem] gap-2" : ""}`} onClick={() => setOpen((o) => !o)}
        aria-expanded={open} aria-haspopup="true" aria-label="Text size" title="Text size" data-testid="text-size-button">
        <Type className="w-6 h-6" aria-hidden="true" /><span className={iconOnly ? "sr-only" : compact ? "hidden sm:inline" : ""}>Text size</span>
      </button>
      {open && (
        <div className="absolute right-0 top-full mt-2 z-50 w-[17rem] max-w-[calc(100vw-2rem)] card p-3 shadow-lift rise" role="group" aria-label="Choose a text size" data-testid="text-size-panel">
          <p className="px-2 pb-2 font-bold text-[1.1rem]">Choose a text size</p>
          {TEXT_SIZES.map((t, i) => (
            <button key={t.id} type="button" onClick={() => { setSize(t.id); setOpen(false); }} aria-pressed={size === t.id}
              className={`w-full flex items-center gap-3 rounded-xl px-3 py-3 text-left hover:bg-brand-tint ${size === t.id ? "bg-brand-tint ring-2 ring-brand" : ""}`}
              data-testid={`text-size-${t.id}`}>
              <span className="w-10 text-center font-bold" style={{ fontSize: `${1.1 + i * 0.35}rem` }} aria-hidden="true">A</span>
              <span className="flex-1 text-[1.1rem]">{t.label}</span>
              {size === t.id && <Check className="w-6 h-6 text-brand" aria-hidden="true" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

/** Reads the question (or any text) out loud using the phone's own voice. */
export const ReadAloudButton = ({ text, label = "Read aloud", className = "", testId = "read-aloud-button" }) => {
  const { canSpeak, speaking, speak, stop } = useSpeech();
  useEffect(() => stop, [text, stop]);
  if (!canSpeak) return null;
  return (
    <button type="button" onClick={() => (speaking ? stop() : speak(text))} className={`btn-secondary min-h-[3rem] px-3 sm:px-4 text-[1.05rem] ${className}`}
      aria-pressed={speaking} data-testid={testId}>
      {speaking ? <StopIcon className="w-5 h-5 fill-current" aria-hidden="true" /> : <Volume2 className="w-6 h-6" aria-hidden="true" />}
      {speaking ? "Stop reading" : label}
    </button>
  );
};

export const ProgressBar = ({ value, max, label, tone = "bg-brand", className = "h-4", testId }) => (
  <div className={`w-full rounded-full bg-line-soft overflow-hidden ${className}`} role="progressbar" aria-valuemin={0} aria-valuemax={max} aria-valuenow={value} aria-label={label} data-testid={testId}>
    <div className={`h-full rounded-full ${tone} transition-[width] duration-500`} style={{ width: `${max ? Math.min(100, (value / max) * 100) : 0}%` }} />
  </div>
);

/** The roulette wheel used as the game's emblem: four segments in the four answer colours. */
export const Wheel = ({ className = "w-16 h-16", spin = false }) => (
  <svg viewBox="0 0 100 100" className={`${className} ${spin ? "spin-once" : ""}`} aria-hidden="true">
    <circle cx="50" cy="50" r="48" fill="#13203B" />
    {["#C62828", "#1E4FD8", "#B45309", "#15803D", "#C62828", "#1E4FD8", "#B45309", "#15803D"].map((c, i) => {
      const a0 = (i * Math.PI) / 4, a1 = ((i + 1) * Math.PI) / 4;
      const p = (a, r) => `${50 + r * Math.sin(a)},${50 - r * Math.cos(a)}`;
      return <path key={i} d={`M50,50 L${p(a0, 42)} A42,42 0 0 1 ${p(a1, 42)} Z`} fill={c} stroke="#FBF8F3" strokeWidth="1.5" />;
    })}
    <circle cx="50" cy="50" r="12" fill="#FBF8F3" stroke="#13203B" strokeWidth="3" />
    <path d="M50 2 L56 14 L44 14 Z" fill="#F5B400" stroke="#13203B" strokeWidth="2" />
  </svg>
);
