import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Lock, Play, ChevronRight, Clock } from "lucide-react";
import { TrainerHeader, LicenceBanner } from "@/components/game/TrainerHeader";
import { trainerApi, DIFFICULTY_LABEL, timerLabel } from "@/lib/api";
import { useAuth } from "@/lib/auth";

const GameCard = ({ g, canHost }) => {
  const playable = g.playable && canHost;
  const inner = (
    <>
      <div className="flex items-start justify-between gap-3">
        <span className={`font-num font-extrabold text-3xl ${playable ? "text-amber-300" : "text-slate-600"}`}>{g.number === 0 ? "★" : String(g.number).padStart(2, "0")}</span>
        {playable ? (
          <span className="rounded-full bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 text-[11px] font-extrabold tracking-widest px-2.5 py-1" data-testid={`game-status-${g.number}`}>PLAYABLE</span>
        ) : (
          <span className="rounded-full bg-slate-800 border border-slate-700 text-slate-400 text-[11px] font-bold tracking-widest px-2.5 py-1 inline-flex items-center gap-1" data-testid={`game-status-${g.number}`}>
            <Lock className="w-3 h-3" aria-hidden="true" /> {g.playable ? "LICENCE NEEDED" : "COMING SOON"}
          </span>
        )}
      </div>
      <h3 className={`mt-4 font-display font-bold text-base sm:text-lg leading-snug ${playable ? "text-white" : "text-slate-400"}`}>{g.title}</h3>
      {g.subtitle && <p className="mt-1 text-sm text-cyan-200">{g.subtitle}</p>}
      {g.description && <p className="mt-1 text-xs text-slate-400">{g.description}</p>}
      {g.playable && <p className="mt-2 text-[11px] text-slate-500 font-num">{g.question_count} questions in the bank</p>}
      {playable && <span className="mt-5 inline-flex items-center gap-2 rounded-xl bg-amber-400 text-slate-950 font-extrabold px-4 py-2.5 text-sm"><Play className="w-4 h-4" aria-hidden="true" /> Set up game</span>}
    </>
  );
  if (!playable) {
    return <div aria-disabled="true" className="rounded-2xl border border-slate-800 bg-slate-900/50 p-5 opacity-80" data-testid={`game-selection-card-${g.number}`}>{inner}</div>;
  }
  return (
    <Link to={`/trainer/setup/${g.id}`} className="sm:col-span-2 rounded-2xl border-2 border-amber-400/60 bg-gradient-to-br from-indigo-900/60 via-slate-900 to-slate-900 p-6 hover:border-amber-300 hover:-translate-y-0.5 transition-[transform,border-color] shadow-xl shadow-indigo-950/50" data-testid={`game-selection-card-${g.number}`}>
      {inner}
    </Link>
  );
};

export default function TrainerDashboard() {
  const { user } = useAuth();
  const canHost = user?.licence?.ok !== false;
  const [games, setGames] = useState([]);
  const [rooms, setRooms] = useState([]);

  useEffect(() => {
    trainerApi.get("/games").then((r) => setGames(r.data));
    trainerApi.get("/trainer/rooms").then((r) => setRooms(r.data));
  }, []);

  return (
    <div className="min-h-screen">
      <TrainerHeader />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
        <p className="text-xs font-bold uppercase tracking-[0.25em] text-amber-300">Trainer console</p>
        <h1 className="mt-3 font-display font-black text-3xl sm:text-4xl text-white tracking-tight">Choose a game</h1>
        <p className="mt-2 text-slate-400 max-w-2xl">Ten employability games. Interview Roulette is ready to play in this demo – each game goes live as soon as its questions are uploaded.</p>
        <div className="mt-5"><LicenceBanner licence={user?.licence} /></div>

        <div className="mt-8 grid sm:grid-cols-2 lg:grid-cols-4 gap-4" data-testid="game-selection-grid">
          {games.map((g) => <GameCard key={g.id} g={g} canHost={canHost} />)}
        </div>

        <section className="mt-14" aria-labelledby="recent-heading">
          <h2 id="recent-heading" className="text-base md:text-lg font-bold text-white">Your recent rooms</h2>
          {rooms.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500" data-testid="recent-rooms-empty">No rooms yet. Set up Interview Roulette to create your first one.</p>
          ) : (
            <ul className="mt-4 grid md:grid-cols-2 gap-3" data-testid="recent-rooms-list">
              {rooms.map((r) => (
                <li key={r.code}>
                  <Link to={`/trainer/room/${r.code}`} className="flex items-center gap-4 rounded-xl border border-slate-800 bg-slate-900/70 px-4 py-3 hover:border-indigo-400/50 transition-colors" data-testid={`recent-room-${r.code}`}>
                    <span className="font-num font-bold tracking-widest text-amber-300">{r.code}</span>
                    <span className="flex-1 min-w-0 text-sm text-slate-300 truncate">
                      {r.settings.length} Qs · {DIFFICULTY_LABEL[r.settings.difficulty]} · {timerLabel(r.settings.timer)} · {r.player_count} players
                      <span className="block text-xs text-slate-500 inline-flex items-center gap-1"><Clock className="w-3 h-3" aria-hidden="true" />{new Date(r.created_at).toLocaleString("en-GB")}</span>
                    </span>
                    <span className={`text-[11px] font-bold uppercase tracking-wider rounded-full px-2 py-0.5 ${r.phase === "finished" ? "bg-slate-800 text-slate-400" : r.phase === "lobby" ? "bg-cyan-500/20 text-cyan-200" : "bg-emerald-500/20 text-emerald-200"}`}>{r.phase}</span>
                    <ChevronRight className="w-4 h-4 text-slate-500" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}
