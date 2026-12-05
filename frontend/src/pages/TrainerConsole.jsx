import { useState } from "react";
import { useParams, Link } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { Loader2, Play, Pause, PlayCircle, Eye, EyeOff, SkipForward, Square, ArrowLeft, Lightbulb, Timer, Bot, BarChart3, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { trainerApi, formatError, joinLink, DIFFICULTY_LABEL, timerLabel } from "@/lib/api";
import { useRoomSocket } from "@/lib/live";
import { LiveBadge } from "@/components/game/LiveBadge";
import { TrainerHeader } from "@/components/game/TrainerHeader";
import { CountdownRing } from "@/components/game/Countdown";
import { OPTION_STYLES } from "@/components/game/AnswerOption";
import { Leaderboard } from "@/components/game/Leaderboard";
import { InvitePanel, ParticipantList } from "@/components/game/InvitePanel";
import { SessionSummary } from "@/components/game/SessionSummary";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";

const PHASE_LABEL = { lobby: "Lobby", question: "Question active", reveal: "Answer reveal", leaderboard: "Leaderboard", finished: "Game finished" };

const CtrlBtn = ({ onClick, disabled, busy, icon: Icon, children, tone = "bg-indigo-600 hover:bg-indigo-500 text-white", testId }) => (
  <button onClick={onClick} disabled={disabled || busy} className={`h-12 px-5 rounded-xl font-extrabold tracking-wide inline-flex items-center gap-2 disabled:opacity-40 active:scale-95 transition-transform shadow-lg ${tone}`} data-testid={testId}>
    {busy ? <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" /> : <Icon className="w-5 h-5" aria-hidden="true" />}{children}
  </button>
);

const LobbyStage = ({ d }) => (
  <div className="rounded-3xl bg-slate-900/80 border border-slate-800 p-6 sm:p-8 grid md:grid-cols-[1fr_auto] gap-8 items-center" data-testid="trainer-lobby-stage">
    <div>
      <p className="text-xs font-bold uppercase tracking-[0.25em] text-cyan-300">Join at</p>
      <p className="mt-2 text-slate-200 break-all">{joinLink(d.code)}</p>
      <p className="mt-6 text-xs font-bold uppercase tracking-[0.25em] text-slate-400">Room code</p>
      <p className="mt-1 font-num font-black text-6xl sm:text-7xl tracking-[0.15em] text-amber-300">{d.code}</p>
      <p className="mt-6 text-slate-400 text-sm">{d.player_count === 0 ? "Share the code, link or QR code. Participants will appear here as they join." : `${d.player_count} ${d.player_count === 1 ? "participant has" : "participants have"} joined. Press Start game when everyone is ready.`}</p>
    </div>
    <div className="bg-white p-4 rounded-2xl justify-self-center" aria-label="QR code to join"><QRCodeSVG value={joinLink(d.code)} size={200} /></div>
  </div>
);

const QuestionStage = ({ d, showKey }) => {
  const q = d.question;
  const reveal = d.phase === "reveal";
  const total = Math.max(1, d.answered_count);
  return (
    <div className="rounded-3xl bg-slate-900/80 border border-slate-800 p-5 sm:p-7" data-testid="trainer-question-stage">
      <div className="flex gap-6 items-start">
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap gap-2 mb-3">
            <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-cyan-300">{q.subtopic}</span>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">· {q.difficulty} · {q.id}</span>
          </div>
          <h2 className="font-display font-bold text-xl sm:text-2xl lg:text-3xl text-white leading-snug" data-testid="trainer-question-text">{q.question}</h2>
        </div>
        {d.phase === "question" && <CountdownRing remainingMs={d.remaining_ms} durationMs={d.duration_ms} paused={d.paused} size={130} testId="trainer-countdown" />}
      </div>
      <div className="mt-6 grid sm:grid-cols-2 gap-3">
        {q.options.map((o, i) => {
          const s = OPTION_STYLES[i];
          const correct = i === q.correct_index;
          const mark = reveal || showKey;
          const n = d.distribution?.[i] || 0;
          return (
            <div key={i} className={`relative overflow-hidden rounded-2xl border-2 p-4 ${mark && correct ? "border-emerald-400 bg-emerald-950/60" : reveal ? "border-slate-700 bg-slate-900 opacity-70" : `${s.soft}`}`} data-testid={`trainer-option-${"abcd"[i]}`}>
              <div className="absolute inset-y-0 left-0 bg-white/5" style={{ width: `${(n / total) * 100}%`, transition: "width 0.4s" }} aria-hidden="true" />
              <div className="relative flex items-center gap-3">
                <span className={`w-9 h-9 rounded-lg ${s.bg} grid place-items-center shrink-0`}><s.Icon className="w-4 h-4 fill-current text-white" aria-hidden="true" /></span>
                <span className="flex-1 text-white font-semibold">{o}</span>
                {mark && correct && <span className="rounded-full bg-emerald-400 text-emerald-950 px-2 py-0.5 text-[11px] font-extrabold uppercase">✓ {reveal ? "Correct" : "Answer key"}</span>}
                <span className="font-num font-bold text-slate-200" aria-label={`${n} answers`} data-testid={`trainer-option-count-${"abcd"[i]}`}>{n}</span>
              </div>
            </div>
          );
        })}
      </div>
      <p className="mt-4 text-sm text-slate-400 inline-flex items-center gap-2" data-testid="trainer-answered-count">
        {d.phase === "question" && d.player_count > 0 && d.answered_count === d.player_count && <CheckCircle2 className="w-4 h-4 text-emerald-300" aria-hidden="true" />}
        {d.answered_count} of {d.player_count} participants answered{d.phase === "question" && !d.timer && d.player_count > 0 && d.answered_count === d.player_count ? " – everyone's in, reveal when ready" : ""}
      </p>
      {reveal && (
        <div className="mt-4 rounded-2xl bg-indigo-950/60 border border-indigo-500/40 p-4 flex gap-3" data-testid="trainer-explanation">
          <Lightbulb className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" aria-hidden="true" />
          <p className="text-slate-200">{q.explanation}</p>
        </div>
      )}
    </div>
  );
};

const LeaderboardStage = ({ d }) => (
  <div className="space-y-4" data-testid="trainer-leaderboard-stage">
    <Leaderboard rows={d.leaderboard} title="Standings" testId="trainer-standings" />
  </div>
);

const StatusBar = ({ d }) => {
  const timedStep = !!d.timer && d.remaining_ms != null && d.phase !== "question" && d.phase !== "lobby";
  const pct = d.total ? Math.max(0, ((d.q_index + (["reveal", "leaderboard", "finished"].includes(d.phase) ? 1 : 0)) / d.total) * 100) : 0;
  return (
    <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-4 flex flex-wrap items-center gap-4" data-testid="trainer-status-bar">
      <div className="flex-1 min-w-[12rem]">
        <div className="flex items-center gap-3">
          <span className="font-display font-bold text-white" data-testid="trainer-question-progress">{d.q_index >= 0 ? `Question ${Math.min(d.q_index + 1, d.total)} of ${d.total}` : `${d.total} questions ready`}</span>
          <span className={`text-[11px] font-bold uppercase tracking-wider rounded-full px-2 py-0.5 ${d.paused ? "bg-amber-400 text-slate-950" : "bg-slate-800 text-cyan-200"}`} data-testid="trainer-phase-badge">{d.paused ? "Paused" : PHASE_LABEL[d.phase]}</span>
        </div>
        <div className="mt-2 h-2 rounded-full bg-slate-800 overflow-hidden"><div className="h-full bg-gradient-to-r from-cyan-400 to-amber-400 transition-[width] duration-500" style={{ width: `${pct}%` }} /></div>
        <p className="mt-2 text-xs text-slate-400">{DIFFICULTY_LABEL[d.difficulty]} · {timerLabel(d.timer)}</p>
      </div>
      {timedStep && (
        <div className="flex items-center gap-2 text-sm text-slate-300" data-testid="trainer-auto-advance">
          <Timer className="w-4 h-4" aria-hidden="true" /> Auto-advancing
          <CountdownRing remainingMs={d.remaining_ms} durationMs={d.duration_ms} paused={d.paused} size={64} testId="trainer-step-countdown" />
        </div>
      )}
    </div>
  );
};

const Controls = ({ d, act, busy, showKey, setShowKey }) => {
  const manual = !d.timer;
  const active = !["lobby", "finished"].includes(d.phase);
  const nextLabel = d.phase === "reveal" && d.is_last_question ? "Finish & show results" : "Next question";
  return (
    <div className="flex flex-wrap items-center gap-3" data-testid="trainer-controls">
      {d.phase === "lobby" && <CtrlBtn icon={Play} onClick={() => act("start")} busy={busy === "start"} disabled={d.player_count === 0} tone="bg-amber-400 hover:bg-amber-300 text-slate-950" testId="trainer-start-game-button">Start game</CtrlBtn>}
      {active && (d.paused
        ? <CtrlBtn icon={PlayCircle} onClick={() => act("resume")} busy={busy === "resume"} tone="bg-emerald-600 hover:bg-emerald-500 text-white" testId="trainer-pause-resume-button">Resume</CtrlBtn>
        : <CtrlBtn icon={Pause} onClick={() => act("pause")} busy={busy === "pause"} tone="bg-slate-700 hover:bg-slate-600 text-white" testId="trainer-pause-resume-button">Pause</CtrlBtn>)}
      {manual && d.phase === "question" && <CtrlBtn icon={Eye} onClick={() => act("reveal")} busy={busy === "reveal"} disabled={d.paused} tone="bg-amber-400 hover:bg-amber-300 text-slate-950" testId="trainer-close-reveal-button">Close &amp; reveal answer</CtrlBtn>}
      {manual && d.phase === "reveal" && !d.is_last_question && <CtrlBtn icon={BarChart3} onClick={() => act("standings")} busy={busy === "standings"} disabled={d.paused} tone="bg-slate-700 hover:bg-slate-600 text-white" testId="trainer-standings-button">Show standings</CtrlBtn>}
      {manual && ["reveal", "leaderboard"].includes(d.phase) && <CtrlBtn icon={SkipForward} onClick={() => act("next")} busy={busy === "next"} disabled={d.paused} testId="trainer-next-question-button">{nextLabel}</CtrlBtn>}
      {d.phase === "question" && (
        <button onClick={() => setShowKey((s) => !s)} className="h-12 px-4 rounded-xl border border-slate-700 text-slate-300 hover:text-white inline-flex items-center gap-2 text-sm font-semibold" data-testid="trainer-toggle-answer-key">
          {showKey ? <EyeOff className="w-4 h-4" aria-hidden="true" /> : <Eye className="w-4 h-4" aria-hidden="true" />}{showKey ? "Hide answer key" : "Show answer key"}
        </button>
      )}
      {d.phase !== "finished" && d.phase !== "lobby" && (
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <button className="ml-auto h-12 px-4 rounded-xl border border-rose-500/50 text-rose-200 hover:bg-rose-950/60 inline-flex items-center gap-2 font-bold" data-testid="trainer-end-game-button"><Square className="w-4 h-4" aria-hidden="true" /> End game</button>
          </AlertDialogTrigger>
          <AlertDialogContent className="bg-slate-950 border-slate-700">
            <AlertDialogHeader>
              <AlertDialogTitle className="text-white">End the game now?</AlertDialogTitle>
              <AlertDialogDescription>Results so far will be saved and everyone will see the final leaderboard.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel data-testid="trainer-end-game-cancel">Keep playing</AlertDialogCancel>
              <AlertDialogAction onClick={() => act("end")} className="bg-rose-600 hover:bg-rose-500" data-testid="trainer-end-game-confirm">End game</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
      {d.phase !== "finished" && (
        <button onClick={() => act("add_bots")} disabled={busy === "add_bots" || d.player_count >= 40} className="h-12 px-4 rounded-xl border border-dashed border-cyan-500/50 text-cyan-200 hover:bg-cyan-950/40 inline-flex items-center gap-2 text-sm font-semibold disabled:opacity-40" data-testid="trainer-add-bots-button" title="Demo only: adds simulated participants so you can see a full room">
          {busy === "add_bots" ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Bot className="w-4 h-4" aria-hidden="true" />} Add 10 simulated players
        </button>
      )}
      {!manual && active && <p className="w-full text-xs text-slate-500">Timed mode: questions close when time runs out or everyone has answered, then reveal and advance automatically.</p>}
    </div>
  );
};

export default function TrainerConsole() {
  const { code: raw } = useParams();
  const code = raw.toUpperCase();
  const [busy, setBusy] = useState(null);
  const [showKey, setShowKey] = useState(false);
  const { state: d, setState, status, fatal } = useRoomSocket(code, { role: "trainer" });

  const act = async (a) => {
    setBusy(a);
    try {
      const { data } = a === "add_bots" ? await trainerApi.post(`/trainer/rooms/${code}/add_bots`, { count: 10 }) : await trainerApi.post(`/trainer/rooms/${code}/${a}`);
      if (a === "add_bots") toast.success(`${data.added} simulated players joined`);
      else setState((prev) => ({ ...prev, ...data }));
    } catch (e) {
      toast.error(formatError(e));
    } finally {
      setBusy(null);
    }
  };

  if (!d) {
    return (
      <div className="min-h-screen"><TrainerHeader />
        <div className="grid place-items-center py-24 text-slate-400" data-testid="trainer-console-loading">
          {fatal ? <div className="text-center"><p className="text-white font-bold">{fatal.message}</p><Link to="/trainer" className="mt-4 inline-block text-amber-300 underline">Back to games</Link></div> : <Loader2 className="w-7 h-7 animate-spin" aria-label="Loading" />}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen" data-testid="trainer-console" data-phase={d.phase}>
      <TrainerHeader>
        <LiveBadge status={status} />
        <span className="hidden sm:inline-flex items-center gap-2 rounded-full bg-slate-800 px-3 py-1 text-xs">Room <span className="font-num font-bold tracking-widest text-amber-300">{d.code}</span></span>
      </TrainerHeader>
      {d.paused && <div className="bg-amber-400 text-slate-950 text-center font-bold py-2 text-sm" role="status" data-testid="trainer-paused-banner">Game paused – countdown frozen. Press Resume to continue.</div>}
      {status === "reconnecting" && <div className="bg-amber-500/15 text-amber-200 text-center text-sm py-2" role="status">Connection lost – reconnecting. The game keeps running on the server.</div>}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 space-y-5">
          <div className="flex items-center gap-2 text-sm">
            <Link to="/trainer" className="inline-flex items-center gap-1 text-slate-400 hover:text-white" data-testid="console-back-link"><ArrowLeft className="w-4 h-4" aria-hidden="true" />Games</Link>
            <span className="text-slate-600">/</span>
            <span className="text-slate-200 font-semibold">{d.game_title}</span>
          </div>
          <StatusBar d={d} />
          <Controls d={d} act={act} busy={busy} showKey={showKey} setShowKey={setShowKey} />
          {d.phase === "lobby" && <LobbyStage d={d} />}
          {["question", "reveal"].includes(d.phase) && d.question && <QuestionStage d={d} showKey={showKey} />}
          {d.phase === "leaderboard" && <LeaderboardStage d={d} />}
          {d.phase === "finished" && <SessionSummary code={code} leaderboard={d.leaderboard} />}
        </div>
        <aside className="lg:col-span-4 space-y-5">
          {d.phase !== "finished" && <InvitePanel code={d.code} title={d.game_title} />}
          <ParticipantList players={d.players} phase={d.phase} />
          <Leaderboard rows={d.leaderboard} />
        </aside>
      </main>
    </div>
  );
}
