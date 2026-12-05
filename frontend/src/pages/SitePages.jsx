import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { SiteNav } from "@/components/site/SiteNav";
import { GameLibrary } from "@/components/site/GameLibrary";
import { Input } from "@/components/ui/input";

export function GamesPage() {
  return (
    <div className="min-h-screen emp-grid">
      <SiteNav />
      <main className="max-w-6xl mx-auto px-5 sm:px-8 py-12" data-testid="games-page">
        <p className="text-xs font-bold uppercase tracking-[0.25em] text-amber-300">Game library</p>
        <h1 className="mt-3 font-display font-black text-3xl sm:text-4xl text-white">Ten games. One for every step into work.</h1>
        <p className="mt-2 text-slate-400 max-w-2xl">Play the Interview Roulette demo on your own, join a live room with a code, or sign in as a trainer to host a session.</p>
        <div className="mt-8"><GameLibrary /></div>
      </main>
    </div>
  );
}

export function JoinCodePage() {
  const [code, setCode] = useState("");
  const nav = useNavigate();
  const submit = (e) => {
    e.preventDefault();
    if (code.trim().length >= 4) nav(`/join/${code.trim().toUpperCase()}`);
  };
  return (
    <div className="min-h-screen emp-grid">
      <SiteNav />
      <main className="max-w-md mx-auto px-5 py-14">
        <form onSubmit={submit} className="rounded-3xl bg-slate-900/90 border border-slate-800 p-6 shadow-2xl" data-testid="join-code-page">
          <h1 className="font-display font-bold text-2xl text-white">Join a live game</h1>
          <p className="mt-1 text-sm text-slate-400">Enter the room code from your trainer, or scan their QR code.</p>
          <label htmlFor="jc" className="block mt-6 text-sm font-semibold text-slate-200">Room code</label>
          <Input id="jc" value={code} onChange={(e) => setCode(e.target.value.toUpperCase().slice(0, 6))} autoComplete="off" autoFocus
            placeholder="e.g. K7Q2MX" className="mt-2 h-14 text-2xl font-num font-bold tracking-[0.3em] bg-slate-950 border-slate-700 placeholder:text-base placeholder:tracking-normal" data-testid="join-code-page-input" />
          <button type="submit" disabled={code.trim().length < 4} className="mt-4 w-full h-14 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold inline-flex items-center justify-center gap-2 disabled:opacity-40" data-testid="join-code-page-submit">
            Continue <ArrowRight className="w-5 h-5" aria-hidden="true" />
          </button>
        </form>
      </main>
    </div>
  );
}
