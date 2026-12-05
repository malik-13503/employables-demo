import { useEffect, useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { ArrowRight, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Wordmark } from "@/components/game/Brand";
import { Input } from "@/components/ui/input";
import { publicApi, formatError, getPlayer, setPlayer } from "@/lib/api";

export default function JoinRoom() {
  const { code: raw } = useParams();
  const code = raw.toUpperCase();
  const nav = useNavigate();
  const [room, setRoom] = useState(null);
  const [error, setError] = useState("");
  const [nickname, setNickname] = useState("");
  const [busy, setBusy] = useState(false);
  const [learner, setLearner] = useState("");
  const existing = getPlayer(code);

  useEffect(() => {
    publicApi.get(`/rooms/${code}`).then((r) => setRoom(r.data)).catch((e) => setError(formatError(e)));
  }, [code]);

  const join = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { data } = await publicApi.post(`/rooms/${code}/join`, { nickname, learner_code: learner.trim() || undefined });
      setPlayer(code, { token: data.token, nickname: data.nickname });
      nav(`/play/${code}`);
    } catch (err) {
      toast.error(formatError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col px-4 py-5">
      <header className="max-w-md w-full mx-auto flex justify-center"><Wordmark size="lg" /></header>
      <main className="flex-1 max-w-md w-full mx-auto flex flex-col justify-start pt-6 sm:pt-10 pb-8 emp-rise">
        {error ? (
          <div className="rounded-2xl bg-slate-900 border border-rose-500/40 p-6" data-testid="join-error">
            <h1 className="font-display font-bold text-xl text-white">Room not found</h1>
            <p className="mt-2 text-slate-400 text-sm">{error}</p>
            <Link to="/" className="mt-5 inline-block text-amber-300 font-semibold underline underline-offset-4" data-testid="join-back-home-link">Try another code</Link>
          </div>
        ) : !room ? (
          <div className="flex justify-center text-slate-400"><Loader2 className="w-6 h-6 animate-spin" aria-label="Loading" /></div>
        ) : (
          <div className="rounded-3xl bg-slate-900/90 border border-slate-800 p-6 shadow-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-slate-400">You're joining</p>
            <h1 className="mt-2 font-display font-bold text-2xl text-white leading-tight" data-testid="join-game-title">{room.game_title}</h1>
            <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-slate-800 px-3 py-1 text-sm">
              Room <span className="font-num font-bold tracking-widest text-amber-300" data-testid="join-room-code">{room.code}</span>
            </p>
            {room.phase === "finished" ? (
              <p className="mt-6 text-slate-300" data-testid="join-room-finished">This game has finished. Ask your trainer for a new room code.</p>
            ) : (
              <>
                {existing && (
                  <button onClick={() => nav(`/play/${code}`)} className="mt-6 w-full rounded-xl border border-indigo-400/60 bg-indigo-600/20 px-4 py-3 text-left text-white font-semibold" data-testid="join-continue-button">
                    Continue as <span className="text-indigo-200">{existing.nickname}</span>
                  </button>
                )}
                <form onSubmit={join} className="mt-6">
                  <label htmlFor="nickname" className="text-sm font-semibold text-slate-200">Choose a nickname</label>
                  <p className="text-xs text-slate-500 mt-1">Shown on the leaderboard. Please don't use your full name or email.</p>
                  <Input id="nickname" value={nickname} onChange={(e) => setNickname(e.target.value.slice(0, 16))} maxLength={16} autoComplete="off" autoFocus
                    placeholder="e.g. QuickThinker" className="mt-3 h-14 text-lg bg-slate-950 border-slate-700" data-testid="participant-nickname-input" />
                  <label htmlFor="learner-code" className="block mt-4 text-sm font-semibold text-slate-200">Learner code <span className="font-normal text-slate-500">(optional)</span></label>
                  <p className="text-xs text-slate-500 mt-1">Only if your trainer gave you one. It links your progress across sessions.</p>
                  <Input id="learner-code" value={learner} onChange={(e) => setLearner(e.target.value.toUpperCase().slice(0, 20))} autoComplete="off"
                    placeholder="e.g. PW-014" className="mt-2 h-12 bg-slate-950 border-slate-700" data-testid="participant-learner-code-input" />
                  <button type="submit" disabled={busy || nickname.trim().length < 2}
                    className="mt-4 w-full h-14 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-lg inline-flex items-center justify-center gap-2 disabled:opacity-40 active:scale-[0.98] transition-transform"
                    data-testid="participant-join-submit-button">
                    {busy ? <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" /> : <>Join game <ArrowRight className="w-5 h-5" aria-hidden="true" /></>}
                  </button>
                </form>
              </>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
