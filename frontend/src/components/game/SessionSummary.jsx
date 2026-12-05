import { useEffect, useState } from "react";
import { trainerApi, formatError, DIFFICULTY_LABEL, timerLabel } from "@/lib/api";
import { WinnerBanner } from "@/components/game/Results";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const SessionSummary = ({ code, leaderboard }) => {
  const [doc, setDoc] = useState(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    trainerApi.get(`/trainer/rooms/${code}/results`).then((r) => setDoc(r.data)).catch((e) => setErr(formatError(e)));
  }, [code]);

  return (
    <div className="space-y-5" data-testid="session-summary">
      <WinnerBanner leaderboard={leaderboard} testId="trainer-winner-banner" />
      {err && <p className="text-rose-300 text-sm">{err}</p>}
      {doc && (
        <section className="rounded-2xl bg-slate-900/80 border border-slate-800 p-4 sm:p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-base md:text-lg font-bold text-white">Private session summary</h2>
            <span className="text-xs text-emerald-300" data-testid="session-saved-indicator">Saved to database</span>
          </div>
          <dl className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div><dt className="text-slate-500">Session ID</dt><dd className="font-num text-slate-200 break-all" data-testid="session-id">{doc.session_id}</dd></div>
            <div><dt className="text-slate-500">Date & time</dt><dd className="text-slate-200">{new Date(doc.finished_at).toLocaleString("en-GB")}</dd></div>
            <div><dt className="text-slate-500">Difficulty</dt><dd className="text-slate-200">{DIFFICULTY_LABEL[doc.difficulty]} · {doc.length} Qs</dd></div>
            <div><dt className="text-slate-500">Timer</dt><dd className="text-slate-200">{timerLabel(doc.timer)}</dd></div>
          </dl>
          <div className="mt-4 overflow-x-auto">
            <Table data-testid="session-summary-table">
              <TableHeader>
                <TableRow>
                  <TableHead>Pos</TableHead><TableHead>Nickname</TableHead><TableHead className="text-right">Coins</TableHead>
                  <TableHead className="text-right">Answered</TableHead><TableHead className="text-right">Correct</TableHead>
                  <TableHead className="text-right">Incorrect</TableHead><TableHead className="text-right">Accuracy</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {doc.participants.map((p) => (
                  <TableRow key={p.player_id} data-testid={`session-row-${p.position}`}>
                    <TableCell className="font-num">{p.position}</TableCell>
                    <TableCell className="font-semibold text-white">{p.nickname}</TableCell>
                    <TableCell className="text-right font-num text-yellow-300">{p.coins}</TableCell>
                    <TableCell className="text-right font-num">{p.answered}/{p.questions_played}</TableCell>
                    <TableCell className="text-right font-num text-emerald-300">{p.correct}</TableCell>
                    <TableCell className="text-right font-num text-rose-300">{p.incorrect}</TableCell>
                    <TableCell className="text-right font-num text-cyan-300">{p.accuracy}%</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <p className="mt-3 text-xs text-slate-500">Accuracy counts educational answers only. Questions: {doc.question_ids.join(", ")}</p>
        </section>
      )}
    </div>
  );
};
