import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Users, Target, CalendarCheck, AlertTriangle, TrendingUp, TrendingDown, Minus, Download, Printer, Loader2, Info, KeyRound } from "lucide-react";
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";
import { toast } from "sonner";
import { TrainerHeader } from "@/components/game/TrainerHeader";
import { trainerApi, formatError, DIFFICULTY_LABEL } from "@/lib/api";
import { useGames } from "@/components/site/GameLibrary";
import { useAuth } from "@/lib/auth";

const STATUS_CLS = { "On track": "bg-emerald-500/20 text-emerald-200 border-emerald-400/40", Monitor: "bg-amber-500/20 text-amber-200 border-amber-400/40", "Needs support": "bg-rose-500/20 text-rose-200 border-rose-400/40", "No data": "bg-slate-800 text-slate-400 border-slate-700" };
const PRIORITY_CLS = { High: "bg-rose-500/20 text-rose-200", Medium: "bg-amber-500/20 text-amber-200", Low: "bg-emerald-500/20 text-emerald-200" };
const fmtDate = (s) => (s ? new Date(s).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "–");

const Stat = ({ icon: Icon, label, value, sub, testId }) => (
  <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-4">
    <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-[0.18em] text-slate-400">{label}<Icon className="w-4 h-4" aria-hidden="true" /></div>
    <p className="mt-2 font-num font-extrabold text-3xl text-white" data-testid={testId}>{value}</p>
    <p className="text-xs text-slate-500">{sub}</p>
  </div>
);

const Bar = ({ label, value, sub }) => (
  <div>
    <div className="flex justify-between text-sm"><span className="text-slate-200">{label}</span><span className="font-num font-bold text-white">{value ?? "–"}%</span></div>
    <div className="mt-1 h-2 rounded-full bg-slate-800 overflow-hidden"><div className={`h-full rounded-full ${value >= 70 ? "bg-emerald-400" : value >= 55 ? "bg-amber-400" : "bg-rose-400"}`} style={{ width: `${value || 0}%` }} /></div>
    {sub && <p className="text-[11px] text-slate-500 mt-0.5">{sub}</p>}
  </div>
);

const Trend = ({ v }) => (v == null ? <span className="text-slate-500 text-xs">–</span> : v > 0 ? <span className="text-emerald-300 text-xs inline-flex items-center gap-1"><TrendingUp className="w-3.5 h-3.5" />+{v}</span>
  : v < 0 ? <span className="text-rose-300 text-xs inline-flex items-center gap-1"><TrendingDown className="w-3.5 h-3.5" />{v}</span> : <span className="text-slate-400 text-xs inline-flex items-center gap-1"><Minus className="w-3.5 h-3.5" />0</span>);

const Card = ({ title, sub, children, className = "", testId }) => (
  <section className={`rounded-2xl bg-slate-900/80 border border-slate-800 p-4 sm:p-5 ${className}`} data-testid={testId}>
    <h2 className="text-base md:text-lg font-bold text-white">{title}</h2>
    {sub && <p className="text-xs text-slate-500">{sub}</p>}
    <div className="mt-4">{children}</div>
  </section>
);

async function download(params, fallback) {
  try {
    const r = await trainerApi.get("/trainer/reports/export", { params, responseType: "blob" });
    const url = URL.createObjectURL(r.data);
    const a = document.createElement("a");
    a.href = url;
    a.download = fallback;
    a.click();
    URL.revokeObjectURL(url);
  } catch (e) {
    toast.error(formatError(e));
  }
}

const LearnerPanel = ({ l, gameId, onPrint }) => (
  <section className="rounded-2xl bg-gradient-to-br from-indigo-950 to-slate-900 border border-indigo-500/40 p-5 space-y-4" data-testid="learner-insight-panel">
    <div>
      <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-cyan-300">Individual insight</p>
      <h2 className="mt-1 font-display font-bold text-xl text-white" data-testid="learner-insight-name">{l.nickname}{l.learner_code && <span className="ml-2 text-xs font-num text-amber-300">{l.learner_code}</span>}</h2>
      <p className="text-sm text-slate-400">{l.sessions_attended} session{l.sessions_attended === 1 ? "" : "s"} · learning score <span className="text-white font-bold" data-testid="learner-insight-accuracy">{l.accuracy ?? "–"}%</span> · {l.correct} correct, {l.incorrect} incorrect, {l.unanswered} unanswered of {l.questions_played}</p>
      {!l.linked && <p className="mt-1 text-[11px] text-slate-500">No learner code – this record covers one session only.</p>}
    </div>
    <div className="space-y-3">{l.topics.map((t) => <Bar key={t.topic} label={t.label} value={t.accuracy} sub={`${t.correct}/${t.attempted} correct`} />)}</div>
    <div className="grid grid-cols-2 gap-3 text-sm">
      <div className="rounded-xl bg-slate-900/70 p-3"><p className="text-[11px] uppercase text-slate-400">Strongest</p><p className="font-bold text-emerald-200">{l.strongest || "–"}</p></div>
      <div className="rounded-xl bg-slate-900/70 p-3"><p className="text-[11px] uppercase text-slate-400">Focus next</p><p className="font-bold text-amber-200">{l.weakest || "–"}</p></div>
    </div>
    {l.history.length > 1 && (
      <div><p className="text-[11px] uppercase text-slate-400 mb-1">Progress across sessions</p>
        <ol className="flex flex-wrap gap-2">{l.history.map((h) => <li key={h.session_id} className="rounded-lg bg-slate-900/70 px-2 py-1 text-xs"><span className="text-slate-400">{fmtDate(h.date)}</span> <span className="font-num font-bold text-white">{h.accuracy}%</span></li>)}</ol>
      </div>
    )}
    <div><p className="text-[11px] uppercase text-slate-400 mb-2">Recommended next steps</p>
      {l.recommendations.length === 0 ? <p className="text-sm text-slate-400">Not enough answers yet for a recommendation.</p> : (
        <ul className="space-y-2" data-testid="learner-recommendations">{l.recommendations.map((r, i) => (
          <li key={i} className="rounded-xl bg-slate-900/70 p-3 text-sm"><span className={`mr-2 rounded px-1.5 py-0.5 text-[10px] font-bold ${PRIORITY_CLS[r.priority]}`}>{r.priority}</span><span className="font-semibold text-white">{r.topic}:</span> <span className="text-slate-300">{r.text}</span></li>
        ))}</ul>
      )}
    </div>
    <div className="flex flex-wrap gap-2 no-print">
      <button onClick={() => download({ kind: "answers", learner: l.key, game_id: gameId || undefined }, `learner-${l.nickname}.csv`)} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-600 px-3 py-2 text-xs font-bold text-white" data-testid="learner-download-csv"><Download className="w-3.5 h-3.5" />Learner CSV</button>
      <button onClick={onPrint} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-600 px-3 py-2 text-xs font-bold text-white" data-testid="learner-print-pdf"><Printer className="w-3.5 h-3.5" />Learner PDF</button>
    </div>
    <p className="text-[11px] text-slate-500">Based only on this learner's quiz answers. Not an assessment of personality, ability or disability.</p>
  </section>
);

export default function TrainerReports() {
  const games = useGames();
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const [branches, setBranches] = useState([]);
  const [branchId, setBranchId] = useState("");
  useEffect(() => {
    if (isAdmin) trainerApi.get("/admin/orgs").then((r) => setBranches(r.data.flatMap((o) => o.branches.map((b) => ({ id: b.id, name: `${o.name} – ${b.name}` }))))).catch(() => {});
  }, [isAdmin]);
  const [gameId, setGameId] = useState("");
  const [rep, setRep] = useState(null);
  const [sel, setSel] = useState(null);
  const [printMode, setPrintMode] = useState("group");

  useEffect(() => {
    setRep(null);
    trainerApi.get("/trainer/reports", { params: { game_id: gameId || undefined, branch_id: branchId || undefined } }).then((r) => { setRep(r.data); setSel(r.data.learners[0]?.key || null); }).catch((e) => toast.error(formatError(e)));
  }, [gameId, branchId]);

  const learner = useMemo(() => rep?.learners.find((l) => l.key === sel), [rep, sel]);
  const progress = useMemo(() => (rep ? [...rep.sessions].reverse().filter((s) => s.avg_accuracy != null).map((s, i) => ({ n: i + 1, date: fmtDate(s.finished_at), accuracy: s.avg_accuracy })) : []), [rep]);
  const print = (mode) => { setPrintMode(mode); setTimeout(() => window.print(), 50); };

  return (
    <div className="min-h-screen" data-print={printMode}>
      <TrainerHeader />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6" data-testid="trainer-reports-page">
        <div className="flex flex-wrap items-end gap-4 justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.25em] text-amber-300">Trainer reports</p>
            <h1 className="mt-2 font-display font-black text-3xl text-white">Learning performance</h1>
            <p className="text-sm text-slate-400">Built from saved sessions only. Learning scores use first answers – game coins and boosts are never included.</p>
            {rep?.scope && <p className="mt-1 text-xs font-bold uppercase tracking-wider text-cyan-300" data-testid="reports-scope">Showing: {rep.scope}{!isAdmin ? " branch only" : ""}</p>}
          </div>
          <div className="flex flex-wrap gap-2 no-print">
            {isAdmin && (
              <select value={branchId} onChange={(e) => setBranchId(e.target.value)} className="h-10 rounded-lg bg-slate-900 border border-slate-700 px-3 text-sm text-white" aria-label="Filter by branch" data-testid="reports-branch-filter">
                <option value="">All branches</option>
                {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            )}
            <select value={gameId} onChange={(e) => setGameId(e.target.value)} className="h-10 rounded-lg bg-slate-900 border border-slate-700 px-3 text-sm text-white" aria-label="Filter by game" data-testid="reports-game-filter">
              <option value="">All games</option>
              {games.filter((g) => g.playable).map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}
            </select>
            <button onClick={() => download({ kind: "learners", game_id: gameId || undefined, branch_id: branchId || undefined }, "learners.csv")} className="h-10 inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 px-3 text-sm font-bold text-white" data-testid="reports-export-learners-csv"><Download className="w-4 h-4" />Learners CSV</button>
            <button onClick={() => download({ kind: "answers", game_id: gameId || undefined, branch_id: branchId || undefined }, "answers.csv")} className="h-10 inline-flex items-center gap-1.5 rounded-lg border border-slate-600 px-3 text-sm font-bold text-white" data-testid="reports-export-answers-csv"><Download className="w-4 h-4" />All answers CSV</button>
            <button onClick={() => print("group")} className="h-10 inline-flex items-center gap-1.5 rounded-lg border border-slate-600 px-3 text-sm font-bold text-white" data-testid="reports-print-pdf"><Printer className="w-4 h-4" />Group PDF</button>
          </div>
        </div>

        {!rep ? <div className="py-20 grid place-items-center"><Loader2 className="w-7 h-7 animate-spin text-slate-400" aria-label="Loading" /></div> : rep.overview.sessions_completed === 0 ? (
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-8 text-center" data-testid="reports-empty"><p className="text-white font-bold">No completed sessions yet.</p><p className="text-sm text-slate-400 mt-1">Run a game to completion and its results will appear here.</p><Link to="/trainer" className="mt-4 inline-block text-amber-300 underline">Host a game</Link></div>
        ) : (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 print-group-only">
              <Stat icon={Users} label="Participants" value={rep.overview.participants} sub={`${rep.overview.linked_learners} with learner codes`} testId="reports-stat-participants" />
              <Stat icon={Target} label="Avg learning score" value={`${rep.overview.avg_accuracy ?? "–"}%`} sub={`${rep.overview.questions_answered} questions · correct answers only`} testId="reports-stat-accuracy" />
              <Stat icon={CalendarCheck} label="Sessions completed" value={rep.overview.sessions_completed} sub="Saved results" testId="reports-stat-sessions" />
              <Stat icon={AlertTriangle} label="Needs support" value={rep.overview.needs_support} sub={`Below ${rep.thresholds.support_below}% · ${rep.overview.improving} improving`} testId="reports-stat-support" />
            </div>

            <div className="grid lg:grid-cols-12 gap-6">
              <Card title="Participant performance" sub="Select a row for detail. Coins are shown for engagement only." className="lg:col-span-7 print-group-only" testId="reports-learner-table">
                <div className="overflow-x-auto -mx-2 max-h-[560px] overflow-y-auto">
                  <table className="w-full text-sm">
                    <thead className="text-[11px] uppercase tracking-wider text-slate-400 text-left"><tr><th className="px-2 py-2">Participant</th><th className="px-2">Sessions</th><th className="px-2">Learning score</th><th className="px-2">Trend</th><th className="px-2">Coins</th><th className="px-2">Status</th></tr></thead>
                    <tbody>{rep.learners.map((l) => (
                      <tr key={l.key} onClick={() => setSel(l.key)} className={`cursor-pointer border-t border-slate-800 ${sel === l.key ? "bg-indigo-600/20" : "hover:bg-slate-800/50"}`} data-testid={`reports-learner-row-${l.nickname}`}>
                        <td className="px-2 py-2.5"><button className="text-left font-semibold text-white" onClick={() => setSel(l.key)}>{l.nickname}</button>{l.learner_code ? <span className="ml-1 inline-flex items-center gap-0.5 text-[10px] text-amber-300"><KeyRound className="w-3 h-3" />{l.learner_code}</span> : null}</td>
                        <td className="px-2 font-num">{l.sessions_attended}</td>
                        <td className="px-2"><span className="font-num font-bold text-white">{l.accuracy ?? "–"}%</span></td>
                        <td className="px-2"><Trend v={l.trend} /></td>
                        <td className="px-2 font-num text-slate-400">{l.total_coins.toLocaleString("en-GB")}</td>
                        <td className="px-2"><span className={`rounded-full border px-2 py-0.5 text-[11px] font-bold ${STATUS_CLS[l.status]}`}>{l.status}</span></td>
                      </tr>
                    ))}</tbody>
                  </table>
                </div>
              </Card>
              <div className="lg:col-span-5">{learner && <LearnerPanel l={learner} gameId={gameId} onPrint={() => print("learner")} />}</div>
            </div>

            <div className="grid lg:grid-cols-2 gap-6 print-group-only">
              <Card title="Accuracy by learning topic" sub="Group average, correct answers only" testId="reports-topic-chart">
                <div className="space-y-3">{rep.topics.map((t) => <Bar key={t.topic} label={t.label} value={t.accuracy} sub={`${t.attempted} answers`} />)}</div>
              </Card>
              <Card title="Progress across sessions" sub="Average learning score per completed session, oldest first" testId="reports-progress-chart">
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={progress} margin={{ left: -20, right: 10, top: 10 }}>
                      <CartesianGrid stroke="#1e293b" />
                      <XAxis dataKey="n" stroke="#64748b" fontSize={11} />
                      <YAxis domain={[0, 100]} stroke="#64748b" fontSize={11} />
                      <Tooltip contentStyle={{ background: "#0f172a", border: "1px solid #334155" }} formatter={(v) => [`${v}%`, "Accuracy"]} labelFormatter={(n) => `Session ${n} · ${progress[n - 1]?.date}`} />
                      <Line type="monotone" dataKey="accuracy" stroke="#22d3ee" strokeWidth={2.5} dot={{ r: 3 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </Card>
            </div>

            <div className="grid lg:grid-cols-2 gap-6 print-group-only">
              <Card title="Strengths, gaps and coaching actions" testId="reports-group-recommendations">
                <p className="text-sm text-slate-300"><span className="text-emerald-300 font-bold">Strongest:</span> {rep.overview.strongest_topics.join(", ") || "–"}</p>
                <p className="text-sm text-slate-300 mt-1"><span className="text-rose-300 font-bold">Weakest:</span> {rep.overview.weakest_topics.join(", ") || "–"}</p>
                <ul className="mt-4 space-y-2">{rep.group_recommendations.map((r, i) => (
                  <li key={i} className="rounded-xl bg-slate-800/60 p-3 text-sm"><span className={`mr-2 rounded px-1.5 py-0.5 text-[10px] font-bold ${PRIORITY_CLS[r.priority]}`}>{r.priority}</span><span className="font-semibold text-white">{r.topic}:</span> <span className="text-slate-300">{r.text}</span></li>
                ))}</ul>
              </Card>
              <Card title="Questions most often answered incorrectly" testId="reports-most-missed">
                <ol className="space-y-2">{rep.most_missed.map((q) => (
                  <li key={q.question_id} className="rounded-xl bg-slate-800/60 p-3 text-sm"><p className="text-white">{q.question}</p><p className="text-xs text-slate-400 mt-1">{q.topic} · {q.question_id} · <span className="text-rose-300 font-bold">{q.wrong_rate}% wrong</span> of {q.attempts}</p></li>
                ))}</ol>
              </Card>
            </div>

            <Card title="Session history" sub="Open a session to see its full summary" className="print-group-only" testId="reports-session-history">
              <ul className="divide-y divide-slate-800">{rep.sessions.map((s) => (
                <li key={s.session_id} className="py-2.5 flex flex-wrap items-center gap-3 text-sm">
                  <span className="text-slate-400 w-28">{fmtDate(s.finished_at)}</span>
                  <span className="text-white font-semibold flex-1 min-w-[10rem]">{s.game_section}{isAdmin && s.branch_name ? <span className="ml-2 text-xs text-slate-400 font-normal">{s.branch_name}</span> : null}</span>
                  <span className="text-slate-400">{s.length} Qs · {DIFFICULTY_LABEL[s.difficulty]} · {s.participants} players</span>
                  <span className="font-num font-bold text-cyan-300 w-14 text-right">{s.avg_accuracy ?? "–"}%</span>
                  {s.room_code && false && <Link to={`/trainer/room/${s.room_code}`} className="text-amber-300 underline no-print" data-testid={`reports-session-link-${s.room_code}`}>View</Link>}
                </li>
              ))}</ul>
            </Card>
            <p className="text-xs text-slate-500 inline-flex items-start gap-1.5"><Info className="w-3.5 h-3.5 mt-0.5 shrink-0" />Participants without a learner code are reported per session. Matching nicknames are never assumed to be the same person.</p>
          </>
        )}
      </main>
    </div>
  );
}
