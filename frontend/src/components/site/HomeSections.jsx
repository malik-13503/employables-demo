import { Link } from "react-router-dom";
import { Users, MessageSquareText, Sparkles, LineChart, Briefcase, GraduationCap, Building2, HeartHandshake, Accessibility, ArrowRight } from "lucide-react";
import { GameLibrary } from "@/components/site/GameLibrary";

const STEPS = [
  { Icon: Users, t: "Join the room", d: "Participants scan a QR code or enter a room code and pick a nickname on their phone. No personal details, no app download." },
  { Icon: MessageSquareText, t: "Answer real scenarios", d: "Realistic UK workplace and interview questions, each followed by a short explanation." },
  { Icon: Sparkles, t: "Build momentum", d: "Three correct answers in a row earn a Momentum Boost: a hint, a second chance, a streak shield or bonus coins." },
  { Icon: LineChart, t: "Coach with evidence", d: "Trainers see accuracy by topic, separate from coins, with suggested next steps." },
];

const BENEFITS = [
  { Icon: Briefcase, t: "Employment advisers", h: "Find the gap in minutes", d: "See which topics each participant struggles with, so one-to-ones start with evidence rather than guesswork." },
  { Icon: GraduationCap, t: "Trainers & tutors", h: "Sessions that run themselves", d: "Ready-made, UK-specific question sets with explanations built in. Launch, play, then review the results." },
  { Icon: Building2, t: "Organisations", h: "Outcomes you can report", d: "Topic-level accuracy and progress over time, kept separate from game coins, with CSV and PDF reports." },
  { Icon: Accessibility, t: "Every participant", h: "Inclusive by design", d: "Untimed option, keyboard-friendly answers, high contrast and no personal data needed to take part." },
];

const SECTORS = [
  ["Colleges & training providers", "Study programmes and adult skills tutorials"],
  ["Councils & combined authorities", "Employment and skills programmes, youth hubs"],
  ["Employment support providers", "Pre-employment courses and group job clubs"],
  ["Charities & community groups", "Confidence-building sessions for people furthest from work"],
];

const Eyebrow = ({ children }) => <p className="text-xs font-bold uppercase tracking-[0.25em] text-amber-300">{children}</p>;

export const HomeSections = () => (
  <>
    <section id="how" className="scroll-mt-24 max-w-6xl mx-auto px-5 sm:px-8 py-16" data-testid="home-how-it-works">
      <Eyebrow>How it works</Eyebrow>
      <h2 className="mt-3 font-display font-bold text-2xl sm:text-3xl text-white max-w-2xl">Game-show energy up front. Measurable learning underneath.</h2>
      <ol className="mt-10 grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {STEPS.map((s, i) => (
          <li key={s.t} className="rounded-2xl bg-slate-900/80 border border-slate-800 p-5">
            <span className="font-num text-sm font-bold text-cyan-300">0{i + 1}</span>
            <s.Icon className="mt-3 w-7 h-7 text-amber-300" aria-hidden="true" />
            <h3 className="mt-3 font-bold text-white">{s.t}</h3>
            <p className="mt-1 text-sm text-slate-400">{s.d}</p>
          </li>
        ))}
      </ol>
    </section>

    <section id="games" className="scroll-mt-24 max-w-6xl mx-auto px-5 sm:px-8 py-16" data-testid="home-game-library">
      <Eyebrow>The game library</Eyebrow>
      <h2 className="mt-3 font-display font-bold text-2xl sm:text-3xl text-white">Ten games. One for every step into work.</h2>
      <p className="mt-2 text-slate-400 max-w-2xl">Employability Foundations and Interview Roulette are ready to play. The remaining games are planned for future releases.</p>
      <div className="mt-8"><GameLibrary /></div>
    </section>

    <section id="why" className="scroll-mt-24 max-w-6xl mx-auto px-5 sm:px-8 py-16" data-testid="home-why">
      <Eyebrow>Why it works</Eyebrow>
      <h2 className="mt-3 font-display font-bold text-2xl sm:text-3xl text-white max-w-2xl">Entertainment that earns its place in the session plan.</h2>
      <div className="mt-6 rounded-2xl border-2 border-amber-400/60 bg-amber-400/10 p-5 max-w-2xl">
        <p className="text-xs font-bold tracking-[0.25em] text-amber-300">THE GOLDEN RULE</p>
        <p className="mt-2 font-display font-bold text-xl text-white">Boosts change coins and chances. They never change learning scores.</p>
      </div>
      <div className="mt-8 grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {BENEFITS.map((b) => (
          <div key={b.t} className="rounded-2xl bg-slate-900/80 border border-slate-800 p-5">
            <b.Icon className="w-7 h-7 text-cyan-300" aria-hidden="true" />
            <p className="mt-3 text-xs font-bold uppercase tracking-wider text-slate-400">{b.t}</p>
            <h3 className="mt-1 font-bold text-white">{b.h}</h3>
            <p className="mt-1 text-sm text-slate-400">{b.d}</p>
          </div>
        ))}
      </div>
    </section>

    <section id="organisations" className="scroll-mt-24 max-w-6xl mx-auto px-5 sm:px-8 py-16" data-testid="home-organisations">
      <div className="rounded-3xl bg-gradient-to-br from-indigo-950 via-slate-900 to-slate-900 border border-indigo-500/30 p-6 sm:p-10 grid lg:grid-cols-2 gap-8">
        <div>
          <Eyebrow>For organisations</Eyebrow>
          <h2 className="mt-3 font-display font-bold text-2xl sm:text-3xl text-white">Built for the people who help others into work.</h2>
          <p className="mt-3 text-slate-400">Designed for group sessions in UK employability settings, with live rooms, QR joining and reporting based on real participant answers.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/trainer/login" className="inline-flex items-center gap-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold px-5 py-3" data-testid="home-org-trainer-button">Trainer sign in <ArrowRight className="w-4 h-4" aria-hidden="true" /></Link>
            <Link to="/play" className="inline-flex items-center gap-2 rounded-xl border border-slate-600 hover:border-slate-400 text-white font-bold px-5 py-3" data-testid="home-org-demo-button">Try the demo</Link>
          </div>
        </div>
        <ul className="grid sm:grid-cols-2 gap-3">
          {SECTORS.map(([t, d]) => (
            <li key={t} className="rounded-2xl bg-slate-900/80 border border-slate-800 p-4">
              <HeartHandshake className="w-5 h-5 text-amber-300" aria-hidden="true" />
              <h3 className="mt-2 font-bold text-white text-sm">{t}</h3>
              <p className="mt-1 text-xs text-slate-400">{d}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>

    <footer className="border-t border-slate-800 py-8 text-center text-xs text-slate-500">
      © The Employables · Coins are virtual and have no monetary value · <Link to="/join" className="underline">Join a game</Link> · <Link to="/trainer/login" className="underline">Trainer sign in</Link>
    </footer>
  </>
);
