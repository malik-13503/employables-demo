import { useEffect, useMemo, useState } from "react";
import { chime } from "@/lib/prefs";

// The eight topics of the question bank, in the order they sit on the wheel, with a short label for each slice.
export const TOPICS = [
  ["Getting prepared", "Preparing", "#C62828"],
  ["First impressions", "Impressions", "#1E4FD8"],
  ["Talking about your experience", "Experience", "#B45309"],
  ["Tricky questions", "Tricky", "#15803D"],
  ["After the interview", "Afterwards", "#7C3AED"],
  ["Phone and video interviews", "Video", "#0E7490"],
  ["Your rights", "Rights", "#BE185D"],
  ["Offers, pay and checks", "Offers", "#4D7C0F"],
];

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** The roulette wheel with a labelled slice for every topic. `rotation` is in degrees. */
export const TopicWheel = ({ rotation = 0, spinning = false, className = "" }) => {
  const n = TOPICS.length;
  const p = (a, r) => `${100 + r * Math.sin((a * Math.PI) / 180)},${100 - r * Math.cos((a * Math.PI) / 180)}`;
  return (
    <svg viewBox="0 0 200 200" className={className} aria-hidden="true">
      <circle cx="100" cy="100" r="98" fill="#13203B" />
      <g style={{ transform: `rotate(${rotation}deg)`, transformOrigin: "100px 100px", transition: spinning ? "transform 2.8s cubic-bezier(.12,.8,.22,1)" : "none" }}>
        {TOPICS.map(([, label, colour], i) => {
          const a0 = (i * 360) / n, a1 = ((i + 1) * 360) / n, mid = a0 + 180 / n;
          return (
            <g key={label}>
              <path d={`M100,100 L${p(a0, 90)} A90,90 0 0 1 ${p(a1, 90)} Z`} fill={colour} stroke="#FBF8F3" strokeWidth="1.5" />
              <text x="100" y="100" transform={`rotate(${mid - 90} 100 100) translate(52 0)`} fill="#fff" fontSize="10.5" fontWeight="700" textAnchor="middle" dominantBaseline="middle"
                style={{ fontFamily: "inherit" }}>{label}</text>
            </g>
          );
        })}
        {Array.from({ length: n }, (_, i) => <circle key={i} cx={p((i * 360) / n, 94).split(",")[0]} cy={p((i * 360) / n, 94).split(",")[1]} r="2.2" fill="#F5B400" />)}
      </g>
      <circle cx="100" cy="100" r="17" fill="#FBF8F3" stroke="#13203B" strokeWidth="4" />
      <circle cx="100" cy="100" r="6" fill="#F5B400" />
      <path d="M100 18 L89 0 L111 0 Z" fill="#F5B400" stroke="#13203B" strokeWidth="2.5" strokeLinejoin="round" />
    </svg>
  );
};

/**
 * Full-screen spin before each question on the big screen: the wheel spins, slows, and lands on the question's topic.
 * Click (or press a key) to skip. People who ask their device for less motion just see the topic.
 */
export const SpinReveal = ({ topic, round, qNumber, sound, onDone }) => {
  const index = Math.max(0, TOPICS.findIndex((t) => t[0] === topic));
  const still = reducedMotion();
  const target = useMemo(() => 360 * 5 - (index * 45 + 22.5) + (Math.random() * 24 - 12), [index]);
  const [rotation, setRotation] = useState(0);
  const [landed, setLanded] = useState(still);

  useEffect(() => {
    if (still) { const t = setTimeout(onDone, 1600); return () => clearTimeout(t); }
    const raf = requestAnimationFrame(() => requestAnimationFrame(() => setRotation(target)));
    if (sound) chime("spin");
    const t1 = setTimeout(() => { setLanded(true); if (sound) chime("open"); }, 2900);
    const t2 = setTimeout(onDone, 4300);
    return () => { cancelAnimationFrame(raf); clearTimeout(t1); clearTimeout(t2); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    // the key only skips the spin: it must not also reach the host's shortcut keys and jump ahead
    const skip = (e) => { e.stopImmediatePropagation(); e.preventDefault(); onDone(); };
    window.addEventListener("keydown", skip, { capture: true, once: true });
    return () => window.removeEventListener("keydown", skip, { capture: true });
  }, [onDone]);

  return (
    <div className="fixed inset-0 z-[60] bg-ink/90 backdrop-blur-sm flex flex-col items-center justify-center gap-[3vh] cursor-pointer" onClick={onDone}
      role="status" aria-live="polite" data-testid="spin-reveal" data-landed={landed}>
      <p className="text-white/90 font-bold text-[clamp(1.4rem,3.4vh,2.2rem)]">Question {qNumber}{round > 1 ? ` · Round ${round}` : ""}</p>
      <TopicWheel rotation={still ? -(index * 45 + 22.5) : rotation} spinning={!still} className="w-[min(56vh,70vw)] h-[min(56vh,70vw)] drop-shadow-2xl" />
      <div className={`min-h-[clamp(4rem,9vh,6rem)] text-center ${landed ? "pop" : "opacity-0"}`}>
        <p className="text-white/80 text-[clamp(1.1rem,2.6vh,1.6rem)]">The topic is</p>
        <p className="text-sun font-bold text-[clamp(2rem,6vh,4rem)] leading-tight" data-testid="spin-topic">{topic}</p>
      </div>
      <p className="absolute bottom-4 text-white/60 text-[1rem]">Click or press any key to skip</p>
    </div>
  );
};

/** A short burst of falling confetti. Purely decorative, and skipped for people who prefer less motion. */
export const Confetti = ({ pieces = 90 }) => {
  const bits = useMemo(() => Array.from({ length: pieces }, (_, i) => ({
    left: Math.random() * 100,
    delay: Math.random() * 1.2,
    dur: 2.6 + Math.random() * 2,
    size: 8 + Math.random() * 8,
    colour: ["#C62828", "#1E4FD8", "#B45309", "#15803D", "#F5B400", "#BE185D"][i % 6],
    spin: Math.random() * 720 - 360,
    round: i % 3 === 0,
  })), [pieces]);
  if (reducedMotion()) return null;
  return (
    <div className="fixed inset-0 pointer-events-none overflow-hidden z-[55]" aria-hidden="true" data-testid="confetti">
      {bits.map((b, i) => (
        <span key={i} className="confetti-bit" style={{
          left: `${b.left}%`, width: b.size, height: b.round ? b.size : b.size * 0.45, background: b.colour,
          borderRadius: b.round ? "9999px" : "2px", animationDelay: `${b.delay}s`, animationDuration: `${b.dur}s`, "--spin": `${b.spin}deg`,
        }} />
      ))}
    </div>
  );
};
