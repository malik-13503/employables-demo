import { useEffect, useState } from "react";
import { useNavigate, useLocation, Link } from "react-router-dom";
import { ArrowRight, Users, Timer, Sparkles, ShieldCheck } from "lucide-react";
import { OfficialLogo } from "@/components/game/Brand";
import { SiteNav } from "@/components/site/SiteNav";
import { HomeSections } from "@/components/site/HomeSections";
import { Input } from "@/components/ui/input";

const PreviewStack = () => (
  <div className="relative h-[360px] sm:h-[420px] hidden md:block" aria-hidden="true">
    <div className="absolute right-6 top-4 w-72 rotate-6 rounded-2xl bg-slate-900 border border-slate-700 p-5 shadow-2xl emp-rise" style={{ animationDelay: "200ms" }}>
      <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-cyan-300">Question 3 of 10</p>
      <p className="mt-2 font-semibold text-white leading-snug">Which of these is a transferable skill?</p>
      <div className="mt-4 grid grid-cols-2 gap-2">
        {["bg-rose-600", "bg-blue-600", "bg-amber-600", "bg-emerald-700"].map((c) => <div key={c} className={`h-9 rounded-lg ${c}`} />)}
      </div>
    </div>
    <div className="absolute left-4 top-40 -rotate-6 rounded-2xl bg-indigo-950/95 border-2 border-amber-300/60 px-4 py-3 shadow-2xl emp-rise" style={{ animationDelay: "380ms" }} data-testid="hero-momentum-badge">
      <span className="font-display font-bold text-xs tracking-widest text-amber-200">MOMENTUM BOOST</span>
      <div className="mt-2 flex gap-1.5">{[0, 1, 2].map((i) => <span key={i} className="h-2 w-8 rounded-full bg-amber-400" />)}</div>
    </div>
    <div className="absolute right-0 bottom-0 w-64 -rotate-3 rounded-2xl bg-slate-900/95 border border-slate-700 p-4 shadow-2xl emp-rise" style={{ animationDelay: "520ms" }}>
      {[["Jas", 1240], ["Morgan", 1105], ["Priya", 980]].map(([n, c], i) => (
        <div key={n} className="flex items-center justify-between py-1.5">
          <span className="text-sm font-semibold text-white"><span className="font-num text-amber-300 mr-2">{i + 1}</span>{n}</span>
          <span className="font-num text-yellow-300 font-bold">{c}</span>
        </div>
      ))}
    </div>
  </div>
);

export default function Landing() {
  const [code, setCode] = useState("");
  const nav = useNavigate();
  const { hash } = useLocation();
  useEffect(() => {
    if (!hash) return undefined;
    const id = setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: "smooth" }), 150);
    return () => clearTimeout(id);
  }, [hash]);
  const submit = (e) => {
    e.preventDefault();
    const c = code.trim().toUpperCase();
    if (c.length >= 4) nav(`/join/${c}`);
  };
  return (
    <div className="min-h-screen emp-grid">
      <SiteNav />
      <div className="max-w-6xl mx-auto px-5 sm:px-10 pt-6">
        <div className="rounded-2xl border border-cyan-400/40 bg-cyan-500/10 px-4 py-3 text-sm text-cyan-50 flex flex-wrap items-center gap-x-4 gap-y-2" data-testid="demo-ribbon">
          <span className="text-[11px] font-extrabold uppercase tracking-widest rounded-full bg-cyan-400 text-slate-950 px-2 py-0.5">Live demo build</span>
          <span className="flex-1 min-w-[14rem]">Interview Roulette is now truly live: every phone and the trainer screen update instantly over a secure live connection.</span>
          <Link to="/trainer/login" className="font-bold underline underline-offset-4" data-testid="demo-ribbon-host">Host a live game →</Link>
        </div>
      </div>
      <main className="px-5 sm:px-10 pt-8 sm:pt-14 pb-16 max-w-6xl mx-auto grid md:grid-cols-2 gap-10 items-center">
        <div className="emp-rise">
          <p className="text-xs font-bold uppercase tracking-[0.25em] text-amber-300 mb-5">Live employability game</p>
          <h1 className="m-0">
            <OfficialLogo className="h-40 sm:h-52 lg:h-60" testId="landing-hero-logo" eager />
          </h1>
          <p className="mt-5 text-slate-400 max-w-md text-sm sm:text-base">Answer quick-fire questions about your skills, earn virtual coins and build momentum for boosts that help on the next question.</p>

          <form onSubmit={submit} className="mt-9 rounded-2xl bg-slate-900/80 border border-slate-800 p-4 sm:p-5 max-w-md shadow-2xl" data-testid="landing-join-form">
            <label htmlFor="room-code" className="text-xs font-bold uppercase tracking-[0.2em] text-slate-400">Got a room code?</label>
            <div className="mt-3 flex gap-2">
              <Input id="room-code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase().slice(0, 6))} placeholder="e.g. K7Q2MX" autoComplete="off"
                className="h-14 text-2xl font-num font-bold tracking-[0.3em] uppercase bg-slate-950 border-slate-700 placeholder:text-base placeholder:tracking-normal placeholder:font-sans placeholder:normal-case" data-testid="participant-join-code-input" />
              <button type="submit" disabled={code.trim().length < 4} className="h-14 px-5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold inline-flex items-center gap-2 disabled:opacity-40 active:scale-95 transition-transform" data-testid="landing-join-submit-button">
                Join <ArrowRight className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <p className="mt-3 text-xs text-slate-500">No download or account needed – just your browser.</p>
          </form>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link to="/play" className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold px-5 py-3" data-testid="hero-try-demo-button">Try the solo demo</Link>
            <a href="#games" className="inline-flex items-center gap-2 rounded-xl border border-slate-600 hover:border-slate-400 text-white font-bold px-5 py-3" data-testid="hero-browse-games-button">Browse the games</a>
          </div>

          <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-400">
            <li className="inline-flex items-center gap-2"><Users className="w-4 h-4 text-cyan-300" aria-hidden="true" />Real multiplayer</li>
            <li className="inline-flex items-center gap-2"><Timer className="w-4 h-4 text-emerald-300" aria-hidden="true" />Timed or untimed</li>
            <li className="inline-flex items-center gap-2"><Sparkles className="w-4 h-4 text-amber-300" aria-hidden="true" />Momentum Boosts</li>
            <li className="inline-flex items-center gap-2"><ShieldCheck className="w-4 h-4 text-indigo-300" aria-hidden="true" />Private results</li>
          </ul>
        </div>
        <PreviewStack />
      </main>
      <HomeSections />
    </div>
  );
}
