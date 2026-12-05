import { useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { Loader2, Lock, KeyRound } from "lucide-react";
import { toast } from "sonner";
import { Wordmark } from "@/components/game/Brand";
import { Input } from "@/components/ui/input";
import { useAuth, takeAuthNotice } from "@/lib/auth";
import { formatError, publicApi } from "@/lib/api";

const DemoAccounts = ({ onPick }) => {
  const [accounts, setAccounts] = useState([]);
  useEffect(() => { publicApi.get("/demo/accounts").then((r) => setAccounts(r.data)).catch(() => {}); }, []);
  if (!accounts.length) return null;
  return (
    <section className="mt-6 rounded-3xl border border-dashed border-cyan-500/40 bg-cyan-950/20 p-5" data-testid="demo-accounts">
      <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-cyan-300"><KeyRound className="w-4 h-4" aria-hidden="true" />Demo accounts</p>
      <p className="mt-1 text-xs text-slate-400">Demo only – click one to fill in the form. Real trainer accounts are created by the admin.</p>
      <ul className="mt-3 space-y-2">
        {accounts.map((a) => (
          <li key={a.email}>
            <button type="button" onClick={() => onPick(a)} className="w-full text-left rounded-xl border border-slate-700 bg-slate-900/80 hover:border-cyan-400/60 px-3 py-2.5" data-testid={`demo-account-${a.role}-${a.email.split("@")[0]}`}>
              <span className="block text-sm font-bold text-white">{a.label}</span>
              <span className="block text-[11px] text-slate-400">{a.note}</span>
              <span className="block text-[11px] text-slate-500 font-num mt-0.5">{a.email}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
};

export default function TrainerLogin() {
  const { user, login } = useAuth();
  const nav = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { const n = takeAuthNotice(); if (n) setError(n); }, []);

  if (user) return <Navigate to="/trainer" replace />;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await login(email, password);
      if (res.signed_out_other_device) toast.message("Your account was signed out on your other device (one active sign-in per trainer).");
      nav("/trainer");
    } catch (err) {
      setError(formatError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col px-4 py-5 emp-grid">
      <header className="max-w-md w-full mx-auto flex justify-center"><Wordmark size="lg" /></header>
      <main className="flex-1 max-w-md w-full mx-auto flex flex-col justify-center py-8 emp-rise">
        <form onSubmit={submit} className="rounded-3xl bg-slate-900/90 border border-slate-800 p-6 sm:p-8 shadow-2xl" data-testid="trainer-login-form">
          <span className="w-11 h-11 rounded-xl bg-indigo-600/30 border border-indigo-400/40 grid place-items-center"><Lock className="w-5 h-5 text-indigo-200" aria-hidden="true" /></span>
          <h1 className="mt-4 font-display font-bold text-2xl text-white">Trainer sign in</h1>
          <p className="mt-1 text-sm text-slate-400">Authorised trainers only. Participants don't need an account.</p>
          <label htmlFor="email" className="block mt-6 text-sm font-semibold text-slate-200">Email</label>
          <Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username"
            className="mt-2 h-12 bg-slate-950 border-slate-700" data-testid="trainer-login-email-input" />
          <label htmlFor="password" className="block mt-4 text-sm font-semibold text-slate-200">Password</label>
          <Input id="password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password"
            className="mt-2 h-12 bg-slate-950 border-slate-700" data-testid="trainer-login-password-input" />
          {error && <p role="alert" className="mt-4 text-sm text-rose-300 bg-rose-950/60 border border-rose-500/40 rounded-lg px-3 py-2" data-testid="trainer-login-error">{error}</p>}
          <button type="submit" disabled={busy} className="mt-6 w-full h-12 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold inline-flex items-center justify-center gap-2 disabled:opacity-50 active:scale-[0.98] transition-transform shadow-lg shadow-indigo-600/30" data-testid="trainer-login-submit-button">
            {busy ? <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" /> : "Sign in"}
          </button>
        </form>
        <DemoAccounts onPick={(a) => { setEmail(a.email); setPassword(a.password); setError(""); }} />
      </main>
    </div>
  );
}
