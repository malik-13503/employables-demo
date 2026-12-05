import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { BookOpen, ArrowRight, ArrowLeft, CheckCircle2, XCircle, Lightbulb, Send, MousePointerClick, Flame, RotateCcw, Home as HomeIcon, Trophy, Loader2 } from "lucide-react";
import { api, plural } from "@/lib/api";
import { Logo, Notice, TextSizeButton, ReadAloudButton, ProgressBar } from "@/components/ui";
import { AnswerButton, OPTIONS, TopicChip } from "@/components/answers";
import { ReviewList, NoTimeLimit } from "@/components/game";

/** Practise alone, at your own pace: no timer, no scores to compare – just the right answer and why. */
export default function Practice() {
  const [qs, setQs] = useState(null);
  const [err, setErr] = useState("");
  const [stage, setStage] = useState("intro"); // intro | question | reveal | done
  const [i, setI] = useState(0);
  const [chosen, setChosen] = useState(null);
  const [answers, setAnswers] = useState([]);
  const [streak, setStreak] = useState(0);

  const load = () => { setErr(""); api("/practice").then(setQs).catch((e) => setErr(e.message)); };
  useEffect(load, []);
  const q = qs?.[i];
  const readText = useMemo(() => (q ? `${q.question} ${q.options.map((o, k) => `${OPTIONS[k].letter}: ${o}.`).join(" ")}` : ""), [q]);

  const start = () => { setI(0); setAnswers([]); setStreak(0); setChosen(null); setStage("question"); window.scrollTo(0, 0); };
  const confirm = () => {
    const ok = chosen === q.correct_index;
    setAnswers((a) => [...a, { q, choice: chosen, ok }]);
    setStreak((s) => (ok ? s + 1 : 0));
    setStage("reveal");
    window.scrollTo(0, 0);
  };
  const next = () => {
    if (i + 1 >= qs.length) { setStage("done"); window.scrollTo(0, 0); return; }
    setI(i + 1); setChosen(null); setStage("question"); window.scrollTo(0, 0);
  };
  const right = answers.filter((a) => a.ok).length;
  const last = answers[answers.length - 1];

  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-30 bg-paper/95 backdrop-blur border-b border-line-soft">
        <div className="max-w-xl mx-auto px-4 py-2 flex items-center gap-3 min-h-[4rem]">
          {stage === "question" || stage === "reveal" ? <span className="font-bold text-[1.2rem]" data-testid="practice-progress">Question {i + 1} <span className="font-normal text-ink-soft">of {qs.length}</span></span> : <Logo className="h-12" />}
          <span className="flex-1" />
          {(stage === "question" || stage === "reveal") && <span className="font-bold text-[1.1rem] text-good" aria-label={`${right} right so far`}>{right} right</span>}
          <TextSizeButton compact />
        </div>
        {(stage === "question" || stage === "reveal") && <ProgressBar value={i + (stage === "reveal" ? 1 : 0)} max={qs.length} label="Progress" className="h-1.5 rounded-none" />}
      </header>

      <main className="flex-1 max-w-xl w-full mx-auto px-4">
        {stage === "intro" && (
          <div className="pt-8 space-y-5 rise" data-testid="practice-intro">
            <BookOpen className="w-16 h-16 text-brand" aria-hidden="true" />
            <h1 className="font-bold text-[2.2rem] leading-tight">Practise on your own</h1>
            <ul className="space-y-2 text-[1.2rem]">
              <li className="flex gap-3"><CheckCircle2 className="w-7 h-7 text-good shrink-0" aria-hidden="true" />10 interview questions, from easier to harder</li>
              <li className="flex gap-3"><CheckCircle2 className="w-7 h-7 text-good shrink-0" aria-hidden="true" />No time limit – go at your own pace</li>
              <li className="flex gap-3"><CheckCircle2 className="w-7 h-7 text-good shrink-0" aria-hidden="true" />After each one, see the right answer and why</li>
            </ul>
            {err && <Notice tone="bad">{err} <button type="button" className="underline font-bold" onClick={load}>Try again</button></Notice>}
            <button type="button" className="btn-primary btn-xl w-full" onClick={start} disabled={!qs} data-testid="practice-start">
              {!qs && !err ? <Loader2 className="w-7 h-7 animate-spin" aria-hidden="true" /> : null}Start practising<ArrowRight className="w-7 h-7" aria-hidden="true" />
            </button>
            <p className="text-center"><Link to="/" className="btn-quiet"><ArrowLeft className="w-5 h-5" aria-hidden="true" />Back to the start</Link></p>
          </div>
        )}

        {stage === "question" && q && (
          <>
          <div className={`pt-4 space-y-4 rise ${chosen != null ? "pb-44" : "pb-8"}`} key={i}>
            <div className="card p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2"><TopicChip>{q.topic}</TopicChip><ReadAloudButton text={readText} /></div>
              <h1 className="mt-3 sm:mt-4 font-bold text-[1.4rem] sm:text-[1.65rem] leading-snug" data-testid="practice-question">{q.question}</h1>
              <div className="mt-4"><NoTimeLimit /></div>
            </div>
            <div className="grid gap-3" role="group" aria-label="Answers">
              {q.options.map((o, k) => (
                <AnswerButton key={k} index={k} text={o} state={chosen === k ? "chosen" : "idle"} onClick={() => setChosen(k)} testId={`practice-answer-${OPTIONS[k].letter.toLowerCase()}`} />
              ))}
            </div>
            {chosen == null && <p className="flex items-center justify-center gap-2 text-ink-soft text-[1.1rem]"><MousePointerClick className="w-6 h-6" aria-hidden="true" />Tap the answer you think is right</p>}
          </div>
            {chosen != null && (
              <div className="fixed inset-x-0 bottom-0 z-40 bg-white/95 backdrop-blur border-t-2 border-line-soft shadow-lift" style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}>
                <div className="max-w-xl mx-auto px-4 pt-4 space-y-2">
                  <button type="button" className="btn-primary btn-xl w-full" onClick={confirm} data-testid="practice-confirm"><Send className="w-7 h-7" aria-hidden="true" />Confirm answer {OPTIONS[chosen].letter}</button>
                  <p className="text-center text-ink-soft text-[1rem]">Changed your mind? Tap a different answer.</p>
                </div>
              </div>
            )}
          </>
        )}

        {stage === "reveal" && q && last && (
          <div className="pt-4 pb-10 space-y-4 rise">
            <div className={`rounded-3xl border-[3px] p-5 pop ${last.ok ? "border-good bg-good-tint" : "border-bad bg-bad-tint"}`} role="status" data-testid="practice-result" data-result={last.ok ? "right" : "wrong"}>
              <div className="flex items-center gap-4">
                {last.ok ? <CheckCircle2 className="w-14 h-14 text-good shrink-0" aria-hidden="true" /> : <XCircle className="w-14 h-14 text-bad shrink-0" aria-hidden="true" />}
                <div>
                  <p className="font-bold text-[1.7rem] leading-tight">{last.ok ? "Well done – that's right!" : "Not this time"}</p>
                  {!last.ok && <p className="text-[1.25rem]">The right answer is <span className="font-bold">{OPTIONS[q.correct_index].letter}</span>.</p>}
                  {last.ok && streak >= 2 && <p className="inline-flex items-center gap-2 font-bold text-warn text-[1.15rem]"><Flame className="w-6 h-6" aria-hidden="true" />{streak} right in a row!</p>}
                </div>
              </div>
            </div>
            <section className="rounded-3xl border-2 border-brand bg-brand-tint p-5" data-testid="practice-explanation">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="flex items-center gap-2 font-bold text-[1.35rem]"><Lightbulb className="w-7 h-7 text-warn" aria-hidden="true" />Why?</p>
                <ReadAloudButton text={`${last.ok ? "Well done, that's right." : `The right answer is ${OPTIONS[q.correct_index].letter}: ${q.options[q.correct_index]}.`} ${q.explanation}`} />
              </div>
              <p className="mt-2 text-[1.2rem] leading-relaxed">{q.explanation}</p>
            </section>
            <div className="grid gap-3">
              {q.options.map((o, k) => <AnswerButton key={k} index={k} text={o} disabled state={k === q.correct_index ? "correct" : k === last.choice ? "wrong" : "muted"} />)}
            </div>
            <button type="button" className="btn-primary btn-xl w-full" onClick={next} data-testid="practice-next">
              {i + 1 >= qs.length ? "See how you did" : "Next question"}<ArrowRight className="w-7 h-7" aria-hidden="true" />
            </button>
          </div>
        )}

        {stage === "done" && (
          <div className="pt-6 pb-10 space-y-5 rise" data-testid="practice-done">
            <div className="card p-6 text-center">
              <Trophy className="w-14 h-14 mx-auto text-sun" aria-hidden="true" />
              <p className="mt-3 text-[1.35rem]">You got</p>
              <p className="font-bold text-[3rem] leading-none tabular" data-testid="practice-score">{right} out of {answers.length}</p>
              <p className="text-[1.35rem]">right</p>
              <p className="mt-4 text-[1.15rem] text-ink-soft">{right >= 8 ? "Excellent – you're well prepared!" : right >= 5 ? "Good work – a little more practice and you'll be flying." : "A great start – every question you practise builds confidence."}</p>
            </div>
            {answers.some((a) => !a.ok) && (
              <section>
                <h2 className="font-bold text-[1.4rem] mb-3">{plural(answers.filter((a) => !a.ok).length, "question", "questions")} to look at again</h2>
                <ReviewList items={answers.filter((a) => !a.ok).map((a) => ({ question: a.q.question, your_answer: a.q.options[a.choice], correct_answer: a.q.options[a.q.correct_index], explanation: a.q.explanation }))} />
              </section>
            )}
            <button type="button" className="btn-primary btn-xl w-full" onClick={() => { setQs(null); load(); setStage("intro"); }} data-testid="practice-again"><RotateCcw className="w-7 h-7" aria-hidden="true" />Practise with new questions</button>
            <Link to="/" className="btn-secondary w-full"><HomeIcon className="w-6 h-6" aria-hidden="true" />Back to the start</Link>
          </div>
        )}
      </main>
    </div>
  );
}
