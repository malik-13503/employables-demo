import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { PauseCircle, CheckCircle2, XCircle, MinusCircle, Lightbulb, Users, Volume2, MousePointerClick, Gift, Star, Flame, Send, BookOpen } from "lucide-react";
import { getPlayer, clearPlayer, ordinal, plural } from "@/lib/api";
import { useRoomSocket } from "@/lib/live";
import { Logo, Notice, Spinner, ConnectionBanner, TextSizeButton, ReadAloudButton, ProgressBar } from "@/components/ui";
import { AnswerButton, OPTIONS, TopicChip } from "@/components/answers";
import { Confetti } from "@/components/fx";
import { RewardChooser, RewardNote, ScoreList, Countdown, NoTimeLimit, MyResults, pointsInWords } from "@/components/game";

const buzz = (ms) => { try { navigator.vibrate?.(ms); } catch { /* not supported */ } };

const Header = ({ d }) => (
  <header className="sticky top-0 z-30 bg-paper/95 backdrop-blur border-b border-line-soft">
    <div className="max-w-xl mx-auto px-4 py-2 flex items-center gap-3 min-h-[4rem]">
      {d.phase === "lobby" || d.phase === "finished" ? <Logo className="h-12" link={false} />
        : <span className="min-w-0 font-bold text-[1.2rem] leading-tight" data-testid="player-progress">Question <span className="whitespace-nowrap">{d.q_index + 1} <span className="font-normal text-ink-soft">of {d.total}</span></span></span>}
      <span className="flex-1" />
      {d.phase !== "lobby" && (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-sun-tint border-2 border-sun px-3 py-1 font-bold text-[1.1rem] tabular" aria-label={`You have ${d.me.coins} points`} data-testid="player-points">
          <Star className="w-5 h-5 text-warn fill-current" aria-hidden="true" />{d.me.coins.toLocaleString("en-GB")}
        </span>
      )}
      <TextSizeButton compact />
    </div>
    {d.phase !== "lobby" && d.phase !== "finished" && <ProgressBar value={d.q_index + (d.phase === "question" ? 0 : 1)} max={d.total} label="Progress through the game" className="h-1.5 rounded-none" />}
  </header>
);

const Lobby = ({ d }) => (
  <div className="space-y-5 pt-6 rise" data-testid="player-lobby">
    <div className="text-center">
      <CheckCircle2 className="w-16 h-16 mx-auto text-good" aria-hidden="true" />
      <h1 className="mt-3 font-bold text-[2rem] leading-tight">{d.round > 1 ? `Get ready for round ${d.round}, ${d.me.nickname}!` : `Welcome, ${d.me.nickname}!`}</h1>
      <p className="mt-2 text-[1.25rem]">You're in the game.</p>
    </div>
    <Notice tone="info" title="Please wait – the host will start soon" testId="player-lobby-wait">
      <span className="inline-flex items-center gap-2 mt-1"><Users className="w-5 h-5" aria-hidden="true" />{plural(d.player_count, "person has", "people have")} joined so far</span>
    </Notice>
    <section className="card p-5" aria-labelledby="how-title">
      <h2 id="how-title" className="font-bold text-[1.4rem]">How to play</h2>
      <ol className="mt-3 space-y-4 text-[1.15rem]">
        <li className="flex gap-3"><span className="w-10 h-10 rounded-full bg-brand text-white font-bold grid place-items-center shrink-0">1</span><span>Read the question. Tap <span className="font-bold whitespace-nowrap"><Volume2 className="inline w-5 h-5 -mt-1" aria-hidden="true" /> Read aloud</span> if you'd like to hear it.</span></li>
        <li className="flex gap-3"><span className="w-10 h-10 rounded-full bg-brand text-white font-bold grid place-items-center shrink-0">2</span><span>Tap your answer, then press the blue <span className="font-bold">Confirm</span> button. You can change your mind until you confirm.</span></li>
        <li className="flex gap-3"><span className="w-10 h-10 rounded-full bg-brand text-white font-bold grid place-items-center shrink-0">3</span><span>See the right answer and find out <span className="font-bold">why</span>.</span></li>
        <li className="flex gap-3"><span className="w-10 h-10 rounded-full bg-sun text-ink grid place-items-center shrink-0"><Gift className="w-6 h-6" aria-hidden="true" /></span><span>Get 3 right in a row to win a bonus reward.</span></li>
      </ol>
    </section>
    <section className="card p-5 flex flex-wrap items-center gap-4 justify-between">
      <p className="text-[1.15rem] font-bold">Is the text big enough to read?</p>
      <TextSizeButton />
    </section>
  </div>
);

const QuestionCard = ({ d, q, small = false, readText }) => (
  <div className="card p-4 sm:p-5">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <TopicChip>{q.subtopic}</TopicChip>
      {readText && <ReadAloudButton text={readText} />}
    </div>
    <h1 className={`mt-3 sm:mt-4 font-bold leading-snug ${small ? "text-[1.3rem]" : "text-[1.4rem] sm:text-[1.65rem]"}`} data-testid="question-text">{q.question}</h1>
    {d && d.phase === "question" && (
      <div className="mt-4 flex items-center gap-4">
        {d.timer ? <><Countdown remainingMs={d.remaining_ms} durationMs={d.duration_ms} paused={d.paused} testId="player-countdown" /><span className="text-ink-soft text-[1.05rem]">Answer before the time runs out</span></> : <NoTimeLimit />}
      </div>
    )}
  </div>
);

const QuestionView = ({ d, send, lastError }) => {
  const [chosen, setChosen] = useState(null);
  const [sending, setSending] = useState(false);
  const [msg, setMsg] = useState("");
  const ma = d.my_answer;
  useEffect(() => { setChosen(null); setSending(false); setMsg(""); }, [d.q_index, ma?.choice, ma?.retry_pending, ma?.retry_choice]);
  useEffect(() => { if (lastError) { setSending(false); setMsg(lastError.message); } }, [lastError]);
  const q = d.question;
  const retry = !!ma?.retry_pending;
  const sent = (ma && !retry) || sending;
  const hidden = q.hidden_option;
  const boostNow = d.me.active_boost?.q_index === d.q_index ? d.me.active_boost.kind : null;
  const readText = useMemo(() => `${q.question} ${q.options.map((o, i) => (i === hidden ? "" : `${OPTIONS[i].letter}: ${o}.`)).join(" ")}`, [q, hidden]);

  const pick = (i) => {
    if (sent || d.paused || (retry && i === ma.choice)) return;
    setChosen(i);
    setMsg("");
    buzz(15);
  };
  const confirm = () => {
    if (chosen == null) return;
    if (!send({ type: "answer", q_index: d.q_index, choice: chosen })) { setMsg("The connection dropped for a moment. Please press Confirm again."); return; }
    setSending(true);
    buzz(40);
  };
  const stateOf = (i) => {
    if (retry && i === ma.choice) return "wrong";
    if (sent) {
      const mine = sending ? chosen : ma.retry_choice ?? ma.choice;
      return i === mine ? "sent" : "other";
    }
    return i === chosen ? "chosen" : "idle";
  };

  return (
    <>
    <div className={`space-y-4 pt-4 rise ${chosen != null && !sent ? "pb-44" : "pb-8"}`} key={d.q_index}>
      <QuestionCard d={d} q={q} readText={readText} />
      {boostNow && <RewardNote kind={boostNow} when="now" testId="reward-active" />}
      {retry && <Notice tone="warn" title="Not quite – you have a second try" testId="second-try-banner">Pick a different answer, then press Confirm.</Notice>}
      <div className="grid gap-3" data-testid="answer-options" role="group" aria-label="Answers">
        {q.options.map((o, i) => (i === hidden ? null : (
          <AnswerButton key={i} index={i} text={o} state={stateOf(i)} onClick={() => pick(i)} testId={`answer-${OPTIONS[i].letter.toLowerCase()}`}
            disabled={sent || d.paused || (retry && i === ma.choice)} />
        )))}
      </div>
      {msg && <Notice tone="bad" testId="answer-error">{msg}</Notice>}
      {sent ? (
        <Notice tone="good" title="Answer sent" testId="answer-sent">
          Waiting for everyone else… {d.answered_count} of {d.player_count} have answered.
        </Notice>
      ) : chosen == null && (
        <p className="flex items-center justify-center gap-2 text-ink-soft text-[1.1rem]"><MousePointerClick className="w-6 h-6" aria-hidden="true" />Tap the answer you think is right</p>
      )}
    </div>
    {/* kept outside the animated block: an animation would otherwise pin this bar to the block instead of the screen */}
      {chosen != null && !sent && (
        <div className="fixed inset-x-0 bottom-0 z-40 bg-white/95 backdrop-blur border-t-2 border-line-soft shadow-lift" style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}>
          <div className="max-w-xl mx-auto px-4 pt-4 space-y-2">
            <button type="button" className="btn-primary btn-xl w-full" onClick={confirm} disabled={d.paused} data-testid="confirm-answer">
              <Send className="w-7 h-7" aria-hidden="true" />Confirm answer {OPTIONS[chosen].letter}
            </button>
            <p className="text-center text-ink-soft text-[1rem]">Changed your mind? Tap a different answer.</p>
          </div>
        </div>
      )}
    </>
  );
};

const ResultBanner = ({ d }) => {
  const a = d.my_answer;
  const q = d.question;
  const right = OPTIONS[q.correct_index].letter;
  if (a?.game_correct) {
    return (
      <div className="rounded-3xl border-[3px] border-good bg-good-tint p-5 pop" role="status" data-testid="result-banner" data-result="right">
        <div className="flex items-center gap-4">
          <CheckCircle2 className="w-14 h-14 text-good shrink-0" aria-hidden="true" />
          <div className="flex-1">
            <p className="font-bold text-[1.7rem] leading-tight">{a.correct ? "Well done – that's right!" : "Right on your second try!"}</p>
            <p className="font-bold text-[1.4rem] text-good tabular" data-testid="result-points">+{a.coins} points</p>
          </div>
        </div>
        <p className="mt-2 text-[1.05rem] text-ink-soft">{pointsInWords(a, d.me.streak)}</p>
        {d.me.streak >= 2 && <p className="mt-2 inline-flex items-center gap-2 font-bold text-warn text-[1.15rem]"><Flame className="w-6 h-6" aria-hidden="true" />{d.me.streak} right in a row!</p>}
      </div>
    );
  }
  return (
    <div className={`rounded-3xl border-[3px] p-5 pop ${a ? "border-bad bg-bad-tint" : "border-warn bg-warn-tint"}`} role="status" data-testid="result-banner" data-result={a ? "wrong" : "none"}>
      <div className="flex items-center gap-4">
        {a ? <XCircle className="w-14 h-14 text-bad shrink-0" aria-hidden="true" /> : <MinusCircle className="w-14 h-14 text-warn shrink-0" aria-hidden="true" />}
        <div>
          <p className="font-bold text-[1.7rem] leading-tight">{a ? "Not this time" : "No answer this time"}</p>
          <p className="text-[1.25rem]">The right answer is <span className="font-bold">{right}</span>.</p>
        </div>
      </div>
      {a?.shielded && <p className="mt-2 text-[1.1rem] font-bold">Your reward kept your run of right answers safe.</p>}
    </div>
  );
};

const Rewards = ({ d, send }) => {
  const next = d.me.active_boost && d.me.active_boost.q_index === d.q_index + 1 ? d.me.active_boost.kind : null;
  return (
    <>
      {d.me.boost_offer && <RewardChooser onChoose={(k) => send({ type: "boost", kind: k })} />}
      {next && <RewardNote kind={next} testId="reward-ready" />}
    </>
  );
};

const RevealView = ({ d, send }) => {
  const q = d.question;
  const a = d.my_answer;
  const resultText = a?.game_correct ? "Well done, that's right." : `The right answer is ${OPTIONS[q.correct_index].letter}: ${q.options[q.correct_index]}.`;
  return (
    <div className="space-y-4 pt-4 pb-10 rise">
      <ResultBanner d={d} />
      <Rewards d={d} send={send} />
      <section className="rounded-3xl border-2 border-brand bg-brand-tint p-5" data-testid="explanation">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="flex items-center gap-2 font-bold text-[1.35rem]"><Lightbulb className="w-7 h-7 text-warn" aria-hidden="true" />Why?</p>
          <ReadAloudButton text={`${resultText} ${q.explanation}`} testId="read-explanation" />
        </div>
        <p className="mt-2 text-[1.2rem] leading-relaxed">{q.explanation}</p>
      </section>
      <QuestionCard q={q} small />
      <div className="grid gap-3" aria-label="Answers">
        {q.options.map((o, i) => (
          <AnswerButton key={i} index={i} text={o} disabled testId={`reveal-${OPTIONS[i].letter.toLowerCase()}`}
            state={i === q.correct_index ? "correct" : a && (a.retry_choice ?? a.choice) === i ? "wrong" : a?.choice === i ? "wrong" : "muted"} />
        ))}
      </div>
      <p className="text-center text-ink-soft text-[1.1rem]" role="status">{d.timer ? "The scores are coming up next…" : "Waiting for the host to carry on…"}</p>
    </div>
  );
};

const ScoresView = ({ d, send }) => (
  <div className="space-y-5 pt-6 pb-10 rise" data-testid="player-scores">
    <div className="card p-6 text-center">
      <p className="text-[1.2rem] text-ink-soft">Scores so far</p>
      <p className="font-bold text-[2.2rem] leading-tight" data-testid="player-place">You're {ordinal(d.me.rank)}</p>
      <p className="text-[1.3rem] tabular">with {d.me.coins.toLocaleString("en-GB")} points</p>
    </div>
    <Rewards d={d} send={send} />
    <ScoreList rows={d.leaderboard} />
    <p className="text-center text-ink-soft text-[1.1rem]" role="status">{d.timer ? "The next question is coming up…" : "Waiting for the host to carry on…"}</p>
  </div>
);

export default function Play() {
  const { code: raw } = useParams();
  const code = raw.toUpperCase();
  const nav = useNavigate();
  const player = getPlayer(code);
  const { state: d, status, fatal, lastError, send } = useRoomSocket(code, { token: player?.token });

  useEffect(() => { if (!player) nav(`/join/${code}`, { replace: true }); }, [player, code, nav]);
  useEffect(() => { if (fatal?.code === "not_joined") clearPlayer(code); }, [fatal, code]);

  if (fatal) {
    return (
      <div className="max-w-xl mx-auto px-5 py-10 space-y-5">
        <Logo className="h-14" />
        <Notice tone="bad" title="We couldn't open this game" testId="player-fatal">{fatal.message}</Notice>
        <Link to={fatal.code === "not_found" ? "/join" : `/join/${code}`} className="btn-primary btn-xl w-full">Join a game</Link>
      </div>
    );
  }
  if (!d) return <Spinner label="Opening the game" />;

  return (
    <div className="min-h-screen flex flex-col" data-testid="player-screen" data-phase={d.phase}>
      <Header d={d} />
      <ConnectionBanner status={status} />
      {d.paused && (
        <div className="bg-warn-tint border-b-2 border-warn px-4 py-3 text-center font-bold text-[1.15rem] flex items-center justify-center gap-2" role="status" data-testid="player-paused">
          <PauseCircle className="w-7 h-7 text-warn" aria-hidden="true" />Paused – the host will carry on shortly. Your answers are safe.
        </div>
      )}
      <main className="flex-1 max-w-xl w-full mx-auto px-4">
        {d.phase === "lobby" && <Lobby d={d} />}
        {d.phase === "question" && d.question && <QuestionView d={d} send={send} lastError={lastError} />}
        {d.phase === "reveal" && d.question && <RevealView d={d} send={send} />}
        {d.phase === "leaderboard" && <ScoresView d={d} send={send} />}
        {d.phase === "finished" && (
          <div className="pt-6 pb-10 space-y-5">
            <Confetti key={`c${d.round}`} pieces={60} />
            <MyResults code={code} round={d.round} />
            <Link to="/practice" className="btn-secondary w-full"><BookOpen className="w-6 h-6" aria-hidden="true" />Practise more on your own</Link>
            <p className="text-center text-ink-soft text-[1.05rem]">If the host starts another round, this screen will change by itself.</p>
          </div>
        )}
      </main>
    </div>
  );
}
