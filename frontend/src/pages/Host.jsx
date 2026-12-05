import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { Play, Pause, Eye, ArrowRight, Users, UserPlus, Maximize, Minimize, Volume2, VolumeX, Square, Lightbulb, RotateCcw, Settings2, Home as HomeIcon, Keyboard, CheckCircle2, Loader2, Trophy } from "lucide-react";
import { getHostToken, hostApi, joinUrl, joinLink, LEVEL_LABEL, paceLabel, plural, ordinal } from "@/lib/api";
import { useRoomSocket } from "@/lib/live";
import { chime } from "@/lib/prefs";
import { Logo, Notice, Spinner, ConnectionBanner, TextSizeButton, ReadAloudButton, ProgressBar, Wheel } from "@/components/ui";
import { AnswerTile, OPTIONS, TopicChip } from "@/components/answers";
import { SpinReveal, Confetti } from "@/components/fx";
import { ScoreList, Podium, Countdown } from "@/components/game";

// ---------------------------------------------------------------- stages
const Lobby = ({ d, code }) => {
  const people = d.players;
  return (
    <div className="grid xl:grid-cols-[1.25fr_1fr] gap-6 rise" data-testid="host-lobby">
      <section className="card p-7 flex flex-col md:flex-row gap-8 items-center" aria-labelledby="join-title">
        <div className="flex-1 min-w-0">
          <h2 id="join-title" className="font-bold text-[clamp(1.6rem,2.4vw,2.4rem)] leading-tight">Join on your phone</h2>
          <ol className="mt-5 space-y-5">
            <li>
              <p className="text-[1.25rem] text-ink-soft"><span className="font-bold text-ink">1.</span> Go to</p>
              <p className="font-bold text-[clamp(1.4rem,2.3vw,2.4rem)] break-all leading-tight" data-testid="host-join-url">{joinUrl()}</p>
            </li>
            <li>
              <p className="text-[1.25rem] text-ink-soft"><span className="font-bold text-ink">2.</span> Type this code</p>
              <p className="font-bold tracking-[0.18em] text-[clamp(3rem,7vw,6.5rem)] leading-none text-brand tabular" data-testid="host-room-code">{code}</p>
            </li>
          </ol>
        </div>
        <div className="text-center shrink-0">
          <div className="bg-white p-4 rounded-3xl border-2 border-line-soft inline-block"><QRCodeSVG value={joinLink(code)} size={240} level="M" title={`QR code to join game ${code}`} /></div>
          <p className="mt-2 text-[1.1rem] text-ink-soft max-w-[16rem]">Or point your phone camera at this square</p>
        </div>
      </section>
      <section className="card p-7 flex flex-col min-h-[22rem]" aria-labelledby="players-title">
        <h2 id="players-title" className="font-bold text-[clamp(1.5rem,2.2vw,2.2rem)] flex items-center gap-3"><Users className="w-9 h-9 text-brand" aria-hidden="true" /><span data-testid="host-player-count">{plural(d.player_count, "player", "players")}</span></h2>
        {people.length === 0 ? (
          <div className="flex-1 grid place-items-center text-center text-ink-soft text-[1.3rem]">
            <div><Wheel className="w-24 h-24 mx-auto opacity-90" /><p className="mt-4">Waiting for people to join…</p></div>
          </div>
        ) : (
          <ul className="mt-5 flex flex-wrap gap-3 content-start" data-testid="host-player-list">
            {people.map((p) => (
              <li key={p.nickname} className="pop inline-flex items-center gap-2 rounded-full border-2 border-line-soft bg-paper px-4 py-2 text-[clamp(1.1rem,1.5vw,1.5rem)] font-bold">
                <span className={`w-3 h-3 rounded-full ${p.active ? "bg-good" : "bg-line"}`} aria-hidden="true" />{p.nickname}
                {!p.active && <span className="sr-only">(reconnecting)</span>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};

const QuestionStage = ({ d }) => {
  const q = d.question;
  const reveal = d.phase === "reveal";
  const answered = d.answered_count;
  const everyone = d.player_count > 0 && answered === d.player_count;
  const waiting = d.players.filter((p) => !p.answered && !p.sim).map((p) => p.nickname);
  const readText = reveal
    ? `The right answer is ${OPTIONS[q.correct_index].letter}: ${q.options[q.correct_index]}. ${q.explanation}`
    : `${q.question} ${q.options.map((o, i) => `${OPTIONS[i].letter}: ${o}.`).join(" ")}`;
  return (
    <div className="space-y-4 short:space-y-3" data-testid="host-question" data-reveal={reveal}>
      <div className="flex flex-wrap items-start gap-6">
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <TopicChip>{q.subtopic}</TopicChip>
            <ReadAloudButton text={readText} label={reveal ? "Read the answer aloud" : "Read aloud"} testId="host-read-aloud" className="short:min-h-[2.75rem]" />
          </div>
          <h1 className="mt-3 font-bold leading-[1.15] text-[clamp(1.75rem,min(3.2vw,5vh),3.9rem)]" data-testid="host-question-text">{q.question}</h1>
        </div>
        {d.phase === "question" && (d.timer ? <Countdown remainingMs={d.remaining_ms} durationMs={d.duration_ms} paused={d.paused} size="lg" testId="host-countdown" />
          : <span className="rounded-2xl bg-white border-2 border-line-soft px-5 py-3 text-[1.2rem] font-bold text-ink-soft">No time limit</span>)}
      </div>
      <div className="grid lg:grid-cols-2 gap-4">
        {q.options.map((o, i) => (
          <AnswerTile key={i} index={i} text={o} reveal={reveal} correct={i === q.correct_index} count={d.distribution[i]} total={Math.max(1, answered)} testId={`host-answer-${OPTIONS[i].letter.toLowerCase()}`} />
        ))}
      </div>
      {reveal ? (
        <section className="rounded-3xl border-[3px] border-brand bg-brand-tint px-6 py-4 short:py-3 rise" data-testid="host-explanation">
          <p className="flex items-center gap-3 font-bold text-[clamp(1.3rem,min(1.8vw,3vh),2rem)]"><Lightbulb className="w-8 h-8 text-warn" aria-hidden="true" />Why?</p>
          <p className="mt-1 text-[clamp(1.2rem,min(1.7vw,2.8vh),2rem)] leading-snug">{q.explanation}</p>
        </section>
      ) : (
        <div className="card px-5 py-4 short:py-3 flex flex-wrap items-center gap-x-5 gap-y-2">
          <p className="font-bold text-[clamp(1.3rem,min(1.8vw,3vh),2rem)] tabular" data-testid="host-answered">{answered} of {d.player_count} have answered</p>
          <div className="flex-1 min-w-[12rem]"><ProgressBar value={answered} max={d.player_count} label="Answers received" tone={everyone ? "bg-good" : "bg-brand"} className="h-5" /></div>
          {everyone ? <p className="w-full flex items-center gap-2 text-good font-bold text-[1.3rem]" data-testid="host-everyone-answered"><CheckCircle2 className="w-7 h-7" aria-hidden="true" />Everyone has answered{d.timer ? "" : " – show the answer when you're ready"}</p>
            : !d.timer && waiting.length > 0 && waiting.length <= 8 && <p className="w-full text-ink-soft text-[1.2rem]">Still thinking: {waiting.join(", ")}</p>}
        </div>
      )}
    </div>
  );
};

const ScoresStage = ({ d }) => (
  <div className="max-w-5xl mx-auto space-y-5 rise" data-testid="host-scores">
    <h1 className="font-bold text-[clamp(2rem,3.4vw,3.6rem)] text-center">Scores after question {d.q_index + 1}</h1>
    <ScoreList rows={d.leaderboard} big />
  </div>
);

const Finished = ({ d, code }) => {
  const [res, setRes] = useState(null);
  useEffect(() => { hostApi(code, "results", { method: "GET" }).then(setRes).catch(() => setRes(null)); }, [code, d.round]);
  return (
    <div className="max-w-6xl mx-auto space-y-8 rise" data-testid="host-finished">
      <div className="text-center">
        <Trophy className="w-16 h-16 mx-auto text-sun" aria-hidden="true" />
        <h1 className="mt-2 font-bold text-[clamp(2.2rem,4vw,4rem)] leading-tight">Well played, everyone!</h1>
      </div>
      <Podium rows={d.leaderboard} />
      {res && (
        <section className="card p-6" aria-labelledby="results-title">
          <h2 id="results-title" className="font-bold text-[1.6rem]">Everyone's results</h2>
          <table className="mt-4 w-full text-left text-[clamp(1.1rem,1.5vw,1.45rem)]" data-testid="host-results-table">
            <thead className="text-ink-soft"><tr><th className="py-2 pr-4 font-bold">Place</th><th className="py-2 pr-4 font-bold">Name</th><th className="py-2 pr-4 font-bold">Right answers</th><th className="py-2 font-bold text-right">Points</th></tr></thead>
            <tbody>
              {res.players.map((p) => (
                <tr key={p.nickname} className="border-t border-line-soft">
                  <td className="py-3 pr-4 font-bold">{ordinal(p.position)}</td>
                  <td className="py-3 pr-4 font-bold">{p.nickname}</td>
                  <td className="py-3 pr-4 tabular">{p.correct} of {p.questions_played}</td>
                  <td className="py-3 text-right tabular">{p.points.toLocaleString("en-GB")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
};

// ---------------------------------------------------------------- the host screen
export default function Host() {
  const { code: raw } = useParams();
  const code = raw.toUpperCase();
  const nav = useNavigate();
  const hostToken = getHostToken(code);
  const { state: d, status, fatal } = useRoomSocket(code, { hostToken });
  const [busy, setBusy] = useState(null);
  const [err, setErr] = useState("");
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [sound, setSound] = useState(() => localStorage.getItem("ir_sound") !== "off");
  const [full, setFull] = useState(false);
  const phaseRef = useRef(null);
  const [spin, setSpin] = useState(null); // the wheel spin shown before each new question
  const endSpin = useCallback(() => setSpin(null), []);

  const act = useCallback(async (action, body) => {
    setBusy(action);
    setErr("");
    try { await hostApi(code, action, { body }); } catch (e) { setErr(e.message); } finally { setBusy(null); }
  }, [code]);

  useEffect(() => {
    document.documentElement.classList.add("host-screen");
    return () => document.documentElement.classList.remove("host-screen");
  }, []);

  // a gentle chime when a question opens, the answer is shown, and the game ends
  useEffect(() => {
    if (!d) return;
    const key = `${d.phase}-${d.q_index}-${d.round}`;
    if (phaseRef.current && phaseRef.current !== key && d.phase === "question" && d.question) setSpin({ key, topic: d.question.subtopic });
    if (phaseRef.current && phaseRef.current !== key && sound) {
      if (d.phase === "question") { /* the spin plays its own sounds */ }
      else if (d.phase === "reveal") chime("reveal");
      else if (d.phase === "finished") chime("end");
    }
    phaseRef.current = key;
  }, [d, sound]);

  useEffect(() => {
    const onFs = () => setFull(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);
  const toggleFull = () => {
    const p = document.fullscreenElement ? document.exitFullscreen?.() : document.documentElement.requestFullscreen?.();
    p?.catch?.(() => {});
  };

  const primary = !d ? null : d.paused ? { label: "Carry on", action: "resume", Icon: Play }
    : d.phase === "lobby" ? { label: "Start the game", action: "start", Icon: Play, disabled: d.player_count === 0 }
    : d.phase === "question" ? { label: "Show the answer", action: "reveal", Icon: Eye }
    : d.phase === "reveal" && d.is_last_question ? { label: "See the final results", action: "next", Icon: Trophy }
    : d.phase === "reveal" || d.phase === "leaderboard" ? { label: "Next question", action: "next", Icon: ArrowRight }
    : { label: "Play again with the same players", action: "again", Icon: RotateCcw };

  // Presentation clickers send Page Down / Right arrow; the space bar works too.
  useEffect(() => {
    const onKey = (e) => {
      if (!d || busy) return;
      const tag = e.target?.tagName;
      const typing = ["INPUT", "TEXTAREA", "SELECT"].includes(tag);
      const onButton = tag === "BUTTON" || tag === "A";
      if (typing) return;
      if (["ArrowRight", "PageDown"].includes(e.key) || ((e.key === " " || e.key === "Enter") && !onButton)) {
        if (primary && !primary.disabled) { e.preventDefault(); act(primary.action); }
      } else if (e.key.toLowerCase() === "p" && !["lobby", "finished"].includes(d.phase)) {
        act(d.paused ? "resume" : "pause");
      } else if (e.key.toLowerCase() === "f") {
        toggleFull();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [d, busy, primary, act]);

  if (!hostToken || fatal) {
    return (
      <div className="max-w-2xl mx-auto px-5 py-10 space-y-5">
        <Logo className="h-14" />
        <Notice tone="bad" title="This game can't be hosted from here" testId="host-fatal">
          {fatal?.code === "not_found" ? "This game has closed. Games close after a few hours of not being used." : "Games can only be hosted from the screen that created them."}
        </Notice>
        <Link to="/host" className="btn-primary btn-xl">Create a new game</Link>
      </div>
    );
  }
  if (!d) return <Spinner label="Opening the game" />;

  const timedStep = !!d.timer && ["reveal", "leaderboard"].includes(d.phase) && !d.paused;
  const inGame = !["lobby", "finished"].includes(d.phase);

  return (
    <div className="min-h-screen flex flex-col" data-testid="host-screen" data-phase={d.phase}>
      <header className="bg-white border-b border-line-soft">
        <div className={`max-w-[110rem] mx-auto px-5 flex flex-wrap items-center gap-x-4 gap-y-2 ${inGame ? "py-2" : "py-3"}`}>
          <Logo className={inGame ? "h-12" : "h-14"} link={false} />
          <div className="min-w-0">
            <p className={`font-bold text-[1.4rem] leading-tight ${inGame ? "hidden 2xl:block" : ""}`}>Interview Roulette</p>
            <p className={`text-ink-soft text-[1rem] ${inGame ? "hidden 2xl:block" : ""}`} data-testid="host-settings">{d.length} questions · {LEVEL_LABEL[d.difficulty]} · {paceLabel(d.timer)}</p>
          </div>
          {inGame && <p className="font-bold text-[1.35rem] ml-2" data-testid="host-progress">Question {d.q_index + 1} <span className="font-normal text-ink-soft">of {d.total}</span></p>}
          <span className="flex-1" />
          {d.phase !== "lobby" && <p className="rounded-2xl bg-brand-tint px-4 py-2 text-[1.05rem]">Join at <span className="font-bold">{joinUrl()}</span> · code <span className="font-bold tracking-wider" data-testid="host-header-code">{code}</span></p>}
          <span className="inline-flex items-center gap-2 font-bold text-[1.15rem]"><Users className="w-6 h-6 text-brand" aria-hidden="true" />{d.player_count}</span>
          <button type="button" className="btn-secondary min-h-[3rem] px-3 text-[1rem]" onClick={() => { const v = !sound; setSound(v); localStorage.setItem("ir_sound", v ? "on" : "off"); }} aria-pressed={sound} aria-label="Sound" title={sound ? "Sound is on" : "Sound is off"} data-testid="host-sound">
            {sound ? <Volume2 className="w-6 h-6" aria-hidden="true" /> : <VolumeX className="w-6 h-6" aria-hidden="true" />}<span className={inGame ? "sr-only" : ""}>{sound ? "Sound on" : "Sound off"}</span>
          </button>
          <TextSizeButton compact iconOnly={inGame} />
          <button type="button" className="btn-secondary min-h-[3rem] px-3 text-[1rem]" onClick={toggleFull} title={full ? "Exit full screen (F)" : "Full screen (F)"} data-testid="host-fullscreen">
            {full ? <Minimize className="w-6 h-6" aria-hidden="true" /> : <Maximize className="w-6 h-6" aria-hidden="true" />}<span className={inGame ? "sr-only" : ""}>{full ? "Exit full screen" : "Full screen"}</span>
          </button>
        </div>
        {inGame && <ProgressBar value={d.q_index + (d.phase === "question" ? 0 : 1)} max={d.total} label="Progress through the game" className="h-2 rounded-none" />}
      </header>
      <ConnectionBanner status={status} />
      {spin && d.phase === "question" && <SpinReveal key={spin.key} topic={spin.topic} round={d.round} qNumber={d.q_index + 1} sound={sound} onDone={endSpin} />}
      {d.phase === "finished" && <Confetti key={`c${d.round}`} />}
      {d.paused && (
        <div className="bg-warn-tint border-b-2 border-warn px-5 py-4 text-center font-bold text-[1.5rem] flex items-center justify-center gap-3" role="status" data-testid="host-paused">
          <Pause className="w-8 h-8 text-warn" aria-hidden="true" />Paused – take as long as you need
        </div>
      )}

      <main className={`flex-1 max-w-[110rem] w-full mx-auto px-5 ${inGame ? "py-4 short:py-3" : "py-6"}`}>
        {d.phase === "lobby" && <Lobby d={d} code={code} />}
        {(d.phase === "question" || d.phase === "reveal") && d.question && <QuestionStage d={d} />}
        {d.phase === "leaderboard" && <ScoresStage d={d} />}
        {d.phase === "finished" && <Finished d={d} code={code} />}
      </main>

      <footer className="sticky bottom-0 z-30 bg-white/95 backdrop-blur border-t-2 border-line-soft" data-testid="host-controls">
        <div className={`max-w-[110rem] mx-auto px-5 flex flex-wrap items-center gap-3 ${inGame ? "py-3" : "py-4"}`}>
          {primary && (
            <button type="button" className="btn-primary btn-xl" onClick={() => act(primary.action)} disabled={primary.disabled || !!busy} data-testid="host-primary" data-action={primary.action}>
              {busy === primary.action ? <Loader2 className="w-7 h-7 animate-spin" aria-hidden="true" /> : <primary.Icon className="w-7 h-7" aria-hidden="true" />}{primary.label}
            </button>
          )}
          {d.phase === "reveal" && !d.is_last_question && !d.paused && (
            <button type="button" className="btn-secondary btn-xl" onClick={() => act("standings")} disabled={!!busy} data-testid="host-show-scores">Show the scores</button>
          )}
          {inGame && !d.paused && (
            <button type="button" className="btn-secondary btn-xl" onClick={() => act("pause")} disabled={!!busy} data-testid="host-pause"><Pause className="w-7 h-7" aria-hidden="true" />Pause</button>
          )}
          {d.phase === "lobby" && (
            <button type="button" className="btn-secondary btn-xl" onClick={() => act("add_bots", { count: 10 })} disabled={!!busy || d.player_count >= 40} data-testid="host-add-demo">
              <UserPlus className="w-7 h-7" aria-hidden="true" />Add 10 demo players
            </button>
          )}
          {d.phase === "finished" && (
            <>
              <button type="button" className="btn-secondary btn-xl" onClick={() => nav("/host")} data-testid="host-new-settings"><Settings2 className="w-7 h-7" aria-hidden="true" />New game, different settings</button>
              <Link to="/" className="btn-quiet"><HomeIcon className="w-5 h-5" aria-hidden="true" />Back to the start</Link>
            </>
          )}
          {timedStep && <span className="inline-flex items-center gap-3 text-ink-soft text-[1.15rem]"><Countdown remainingMs={d.remaining_ms} durationMs={d.duration_ms} paused={d.paused} testId="host-step-countdown" />Moving on by itself</span>}
          {d.phase === "lobby" && d.player_count === 0 && <span className="text-ink-soft text-[1.1rem]">The Start button works once someone has joined.</span>}
          <span className="flex-1" />
          {err && <Notice tone="bad" className="w-full order-last" testId="host-error">{err}</Notice>}
          {inGame && (confirmEnd ? (
            <span className="inline-flex flex-wrap items-center gap-2" role="group" aria-label="End the game?">
              <span className="font-bold text-[1.1rem]">End the game now?</span>
              <button type="button" className="btn-danger" onClick={() => { setConfirmEnd(false); act("end"); }} data-testid="host-end-confirm">Yes, end it</button>
              <button type="button" className="btn-secondary" onClick={() => setConfirmEnd(false)}>No, keep playing</button>
            </span>
          ) : (
            <button type="button" className="btn-quiet text-bad" onClick={() => setConfirmEnd(true)} data-testid="host-end"><Square className="w-5 h-5" aria-hidden="true" />End game</button>
          ))}
          {d.phase === "lobby" && <p className="w-full hidden lg:flex items-center gap-2 text-ink-soft text-[0.95rem]"><Keyboard className="w-5 h-5" aria-hidden="true" />Tip: a presentation clicker, the space bar or the right arrow key moves the game on. P pauses. F switches to full screen.</p>}
        </div>
      </footer>
    </div>
  );
}
