import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { ArrowLeft, ArrowRight, Loader2, Check } from "lucide-react";
import { api, setHostToken } from "@/lib/api";
import { Logo, Notice, TextSizeButton } from "@/components/ui";

const Group = ({ legend, help, options, value, onChange, name }) => (
  <fieldset className="space-y-3">
    <legend className="font-bold text-[1.45rem]">{legend}</legend>
    {help && <p className="hint -mt-1">{help}</p>}
    <div className="grid gap-3 sm:grid-cols-2">
      {options.map((o) => {
        const on = value === o.value;
        return (
          <label key={String(o.value)} className={`relative cursor-pointer rounded-2xl border-[3px] p-4 pr-12 min-h-[5rem] flex flex-col justify-center transition-colors has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-brand ${on ? "border-brand bg-brand-tint" : "border-line-soft bg-white hover:border-line"}`}
            data-testid={`setup-${name}-${o.value}`}>
            <input type="radio" name={name} className="sr-only" checked={on} onChange={() => onChange(o.value)} />
            <span className="font-bold text-[1.25rem] leading-tight">{o.label}{o.recommended && <span className="ml-2 align-middle inline-block rounded-full bg-sun px-2.5 py-0.5 text-[0.85rem] font-bold">Recommended</span>}</span>
            {o.sub && <span className="mt-1 text-[1.02rem] text-ink-soft">{o.sub}</span>}
            {on && <Check className="absolute right-4 top-1/2 -translate-y-1/2 w-7 h-7 text-brand" aria-hidden="true" />}
          </label>
        );
      })}
    </div>
  </fieldset>
);

export default function HostSetup() {
  const nav = useNavigate();
  const [length, setLength] = useState(10);
  const [difficulty, setDifficulty] = useState("mixed");
  const [timer, setTimer] = useState(0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const create = async () => {
    setBusy(true);
    setErr("");
    try {
      const r = await api("/rooms", { method: "POST", body: { length, difficulty, timer } });
      setHostToken(r.code, r.host_token);
      nav(`/host/${r.code}`);
    } catch (e) {
      setErr(e.message);
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen">
      <header className="max-w-4xl mx-auto px-5 pt-5 flex items-center justify-between gap-3">
        <Logo className="h-14" />
        <TextSizeButton />
      </header>
      <main className="max-w-4xl mx-auto px-5 py-8 space-y-8">
        <div className="rise">
          <h1 className="font-bold text-[2.3rem] leading-tight">Host a game</h1>
          <p className="mt-2 text-[1.2rem] text-ink-soft">Choose your settings. Then put this screen on a projector or TV – players join on their own phones.</p>
        </div>
        <Group legend="How many questions?" name="length" value={length} onChange={setLength} options={[
          { value: 10, label: "10 questions", sub: "About 15–20 minutes", recommended: true },
          { value: 20, label: "20 questions", sub: "About 30–40 minutes" },
        ]} />
        <Group legend="How hard?" name="difficulty" value={difficulty} onChange={setDifficulty} options={[
          { value: "mixed", label: "Mixed", sub: "Starts gently and builds up", recommended: true },
          { value: "foundation", label: "Easier", sub: "Good for a first session" },
          { value: "intermediate", label: "Medium", sub: "For people with some interview experience" },
          { value: "advanced", label: "Harder", sub: "Rights, offers and tricky situations" },
        ]} />
        <Group legend="What pace?" help="Without a time limit, nobody feels rushed – you move on when the room is ready." name="timer" value={timer} onChange={setTimer} options={[
          { value: 0, label: "No time limit", sub: "You move on when everyone's ready", recommended: true },
          { value: 60, label: "60 seconds a question", sub: "Relaxed, with a little bonus for quick answers" },
          { value: 45, label: "45 seconds a question", sub: "Steady" },
          { value: 30, label: "30 seconds a question", sub: "Brisk – for confident groups" },
        ]} />
        {err && <Notice tone="bad">{err}</Notice>}
        <div className="flex flex-wrap items-center gap-4 pb-10">
          <button type="button" className="btn-primary btn-xl" onClick={create} disabled={busy} data-testid="create-game">
            {busy ? <Loader2 className="w-7 h-7 animate-spin" aria-hidden="true" /> : null}Create the game<ArrowRight className="w-7 h-7" aria-hidden="true" />
          </button>
          <Link to="/" className="btn-quiet"><ArrowLeft className="w-5 h-5" aria-hidden="true" />Back</Link>
        </div>
      </main>
    </div>
  );
}
