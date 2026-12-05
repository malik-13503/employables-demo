import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { ArrowRight, ArrowLeft, Loader2, UserRound } from "lucide-react";
import { api, getPlayer, setPlayer, clearPlayer } from "@/lib/api";
import { Logo, Notice, TextSizeButton } from "@/components/ui";

const clean = (s) => s.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);

export default function Join() {
  const { code: urlCode } = useParams();
  const nav = useNavigate();
  const [code, setCode] = useState(urlCode ? clean(urlCode) : "");
  const [step, setStep] = useState(urlCode ? "checking" : "code");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [, refresh] = useState(0);
  const saved = code.length === 6 ? getPlayer(code) : null;
  const nameRef = useRef(null);

  const checkCode = async (c) => {
    setErr("");
    setBusy(true);
    try {
      const r = await api(`/rooms/${c}`);
      if (r.phase === "finished") throw new Error("This game has finished. Please ask the host for the new game code.");
      setStep("name");
      setTimeout(() => nameRef.current?.focus(), 50);
    } catch (e) {
      setErr(e.message);
      setStep("code");
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => { if (urlCode) checkCode(clean(urlCode)); }, [urlCode]); // eslint-disable-line react-hooks/exhaustive-deps

  const submitCode = (e) => {
    e.preventDefault();
    if (code.length !== 6) { setErr("The game code has 6 letters and numbers. Please check the main screen."); return; }
    checkCode(code);
  };

  const join = async (e) => {
    e.preventDefault();
    setErr("");
    if (name.trim().length < 2) { setErr("Please type your first name (at least 2 letters)."); return; }
    setBusy(true);
    try {
      const r = await api(`/rooms/${code}/join`, { method: "POST", body: { nickname: name.trim() } });
      setPlayer(code, { token: r.token, nickname: r.nickname });
      nav(`/play/${code}`);
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <header className="max-w-xl w-full mx-auto px-5 pt-5 flex items-center justify-between gap-3">
        <Logo className="h-14" />
        <TextSizeButton />
      </header>
      <main className="flex-1 max-w-xl w-full mx-auto px-5 py-8">
        {step === "checking" && <p className="text-[1.2rem] text-ink-soft flex items-center gap-3" role="status"><Loader2 className="w-7 h-7 animate-spin text-brand" aria-hidden="true" />Finding game {code}…</p>}

        {step === "code" && (
          <form onSubmit={submitCode} className="space-y-5 rise" noValidate>
            <div>
              <p className="text-ink-soft text-[1.1rem] font-bold">Step 1 of 2</p>
              <h1 className="font-bold text-[2.1rem] leading-tight">Type the game code</h1>
              <p className="mt-2 text-[1.15rem] text-ink-soft">You'll find it on the main screen. It has 6 letters and numbers.</p>
            </div>
            <label className="label" htmlFor="code">Game code</label>
            <input id="code" className="field text-center font-bold tracking-[0.3em] uppercase text-[min(2rem,9vw)] min-h-[4.5rem]" value={code}
              onChange={(e) => { setCode(clean(e.target.value)); setErr(""); }} autoComplete="off" autoCorrect="off" autoCapitalize="characters"
              spellCheck={false} inputMode="text" maxLength={6} placeholder="ABC123" aria-describedby={err ? "join-error" : undefined} data-testid="join-code-input" autoFocus />
            {err && <div id="join-error"><Notice tone="bad" testId="join-error">{err}</Notice></div>}
            <button type="submit" className="btn-primary btn-xl w-full" disabled={busy} data-testid="join-code-next">
              {busy ? <Loader2 className="w-7 h-7 animate-spin" aria-hidden="true" /> : null}Next<ArrowRight className="w-7 h-7" aria-hidden="true" />
            </button>
            <p className="text-center"><Link to="/" className="btn-quiet"><ArrowLeft className="w-5 h-5" aria-hidden="true" />Back to the start</Link></p>
          </form>
        )}

        {step === "name" && (
          <div className="space-y-5 rise">
            {saved && (
              <div className="card p-5 space-y-3" data-testid="join-continue">
                <p className="text-[1.2rem]">You've already joined this game as <span className="font-bold">{saved.nickname}</span>.</p>
                <button type="button" className="btn-primary btn-xl w-full" onClick={() => nav(`/play/${code}`)} data-testid="join-continue-button">
                  Carry on as {saved.nickname}<ArrowRight className="w-7 h-7" aria-hidden="true" />
                </button>
                <button type="button" className="btn-quiet w-full" onClick={() => { clearPlayer(code); refresh((n) => n + 1); setTimeout(() => nameRef.current?.focus(), 50); }}>Join with a different name</button>
              </div>
            )}
            {!saved && (
              <form onSubmit={join} className="space-y-5" noValidate>
                <div>
                  <p className="text-ink-soft text-[1.1rem] font-bold">Step 2 of 2 · Game {code}</p>
                  <h1 className="font-bold text-[2.1rem] leading-tight">What's your first name?</h1>
                  <p className="mt-2 text-[1.15rem] text-ink-soft">This is how you'll appear on the main screen. Your first name is fine.</p>
                </div>
                <label className="label" htmlFor="name">Your name</label>
                <div className="relative">
                  <UserRound className="w-7 h-7 text-ink-soft absolute left-4 top-1/2 -translate-y-1/2" aria-hidden="true" />
                  <input id="name" ref={nameRef} className="field pl-14" value={name} onChange={(e) => { setName(e.target.value); setErr(""); }}
                    maxLength={16} autoComplete="given-name" autoCapitalize="words" placeholder="For example, Margaret" aria-describedby={err ? "join-error" : undefined} data-testid="join-name-input" />
                </div>
                {err && <div id="join-error"><Notice tone="bad" testId="join-error">{err}</Notice></div>}
                <button type="submit" className="btn-primary btn-xl w-full" disabled={busy} data-testid="join-submit">
                  {busy ? <Loader2 className="w-7 h-7 animate-spin" aria-hidden="true" /> : null}Join the game<ArrowRight className="w-7 h-7" aria-hidden="true" />
                </button>
                <p className="text-center"><button type="button" className="btn-quiet" onClick={() => { setStep("code"); setErr(""); }}><ArrowLeft className="w-5 h-5" aria-hidden="true" />Use a different code</button></p>
              </form>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
