import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Lock, Play, Users } from "lucide-react";
import { publicApi } from "@/lib/api";

export const useGames = () => {
  const [games, setGames] = useState([]);
  useEffect(() => { publicApi.get("/games").then((r) => setGames(r.data)); }, []);
  return games;
};

const GameCard = ({ g }) => (
  <article className={`rounded-2xl border p-5 flex flex-col ${g.playable ? "border-amber-400/60 bg-gradient-to-br from-indigo-900/60 via-slate-900 to-slate-900 shadow-xl" : "border-slate-800 bg-slate-900/50"}`} data-testid={`library-card-${g.id}`}>
    <div className="flex items-center justify-between gap-2">
      <span className="font-num text-xs font-bold tracking-widest text-slate-400">{g.number === 0 ? "STARTER" : `GAME ${String(g.number).padStart(2, "0")}`}{g.label && g.number !== 0 ? ` · ${g.label.toUpperCase()}` : ""}</span>
      {g.playable
        ? <span className="rounded-full bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 text-[11px] font-extrabold tracking-widest px-2.5 py-1">PLAYABLE</span>
        : <span className="rounded-full bg-slate-800 border border-slate-700 text-slate-400 text-[11px] font-bold tracking-widest px-2.5 py-1 inline-flex items-center gap-1"><Lock className="w-3 h-3" aria-hidden="true" />COMING SOON</span>}
    </div>
    <h3 className={`mt-4 font-display font-bold text-lg ${g.playable ? "text-white" : "text-slate-300"}`}>{g.title}</h3>
    <p className="mt-1 text-sm text-slate-400 flex-1">{g.description}</p>
    {g.playable && (
      <div className="mt-5 flex flex-wrap gap-2">
        {g.demo && <Link to="/play" className="inline-flex items-center gap-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold px-4 py-2.5 text-sm" data-testid={`library-play-demo-${g.id}`}><Play className="w-4 h-4" aria-hidden="true" />Play demo</Link>}
        <Link to="/join" className="inline-flex items-center gap-2 rounded-xl border border-slate-600 hover:border-slate-400 text-white font-bold px-4 py-2.5 text-sm" data-testid={`library-join-${g.id}`}><Users className="w-4 h-4" aria-hidden="true" />Join live game</Link>
        <Link to="/trainer/login" className="inline-flex items-center rounded-xl text-cyan-200 hover:text-white font-semibold px-2 py-2.5 text-sm underline underline-offset-4" data-testid={`library-host-${g.id}`}>Host this game</Link>
      </div>
    )}
  </article>
);

export const GameLibrary = () => {
  const games = useGames();
  return (
    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4" data-testid="game-library-grid">
      {games.map((g) => <GameCard key={g.id} g={g} />)}
    </div>
  );
};
