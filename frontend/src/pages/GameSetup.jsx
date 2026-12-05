import { useState } from "react";
import { useNavigate, useParams, Navigate, Link } from "react-router-dom";
import { ArrowLeft, Loader2, Rocket, Infinity as InfinityIcon, Timer } from "lucide-react";
import { toast } from "sonner";
import { TrainerHeader } from "@/components/game/TrainerHeader";
import { trainerApi, formatError, DIFFICULTY_LABEL } from "@/lib/api";
import { useGames } from "@/components/site/GameLibrary";

const Choice = ({ group, value, current, onChange, title, desc, icon: Icon }) => {
  const active = value === current;
  return (
    <button type="button" role="radio" aria-checked={active} onClick={() => onChange(value)}
      className={`text-left rounded-2xl border-2 p-4 transition-[border-color,background-color,transform] active:scale-[0.98] ${active ? "border-amber-400 bg-amber-400/10" : "border-slate-800 bg-slate-900/70 hover:border-slate-600"}`}
      data-testid={`setup-${group}-${value}`}>
      <span className="flex items-center gap-2 font-bold text-white">{Icon && <Icon className="w-4 h-4 text-cyan-300" aria-hidden="true" />}{title}</span>
      {desc && <span className="block mt-1 text-xs text-slate-400">{desc}</span>}
    </button>
  );
};

const Group = ({ label, children, cols = "sm:grid-cols-2" }) => (
  <fieldset className="mt-8">
    <legend className="text-xs font-bold uppercase tracking-[0.2em] text-slate-400 mb-3">{label}</legend>
    <div role="radiogroup" aria-label={label} className={`grid grid-cols-1 ${cols} gap-3`}>{children}</div>
  </fieldset>
);

const MIX = { 10: "3 Foundation · 3 Intermediate · 4 Advanced", 20: "7 Foundation · 7 Intermediate · 6 Advanced" };

export default function GameSetup() {
  const { gameId } = useParams();
  const nav = useNavigate();
  const [length, setLength] = useState(10);
  const [difficulty, setDifficulty] = useState("mixed");
  const [timer, setTimer] = useState(20);
  const [busy, setBusy] = useState(false);

  const games = useGames();
  const game = games.find((g) => g.id === gameId);
  if (games.length && (!game || !game.playable)) return <Navigate to="/trainer" replace />;
  if (!game) return null;

  const create = async () => {
    setBusy(true);
    try {
      const { data } = await trainerApi.post("/trainer/rooms", { game_id: gameId, length, difficulty, timer });
      toast.success(`Room ${data.code} created`);
      nav(`/trainer/room/${data.code}`);
    } catch (e) {
      toast.error(formatError(e));
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen">
      <TrainerHeader />
      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
        <Link to="/trainer" className="inline-flex items-center gap-1 text-sm text-slate-400 hover:text-white" data-testid="setup-back-link"><ArrowLeft className="w-4 h-4" aria-hidden="true" /> All games</Link>
        <p className="mt-6 text-xs font-bold uppercase tracking-[0.25em] text-amber-300">{game.number === 0 ? "Starter game" : `Game ${String(game.number).padStart(2, "0")}${game.label ? ` · ${game.label}` : ""}`}</p>
        <h1 className="mt-2 font-display font-black text-3xl sm:text-4xl text-white tracking-tight">{game.title}</h1>
        <p className="mt-2 text-cyan-200 font-semibold">{game.subtitle}</p>

        <Group label="Game length">
          <Choice group="length" value={10} current={length} onChange={setLength} title="Short game – 10 questions" desc="About 8–10 minutes" />
          <Choice group="length" value={20} current={length} onChange={setLength} title="Full game – 20 questions" desc="About 15–20 minutes" />
        </Group>

        <Group label="Difficulty" cols="grid-cols-2 sm:grid-cols-4">
          {game.difficulties.map((v) => <Choice key={v} group="difficulty" value={v} current={difficulty} onChange={setDifficulty} title={DIFFICULTY_LABEL[v]} desc={v === "mixed" ? `${game.question_count} in bank` : `${game.counts?.[v] ?? 0} in bank`} />)}
        </Group>
        {difficulty === "mixed" && <p className="mt-2 text-xs text-slate-400" data-testid="setup-mixed-plan">Mix: {MIX[length]}</p>}
        {difficulty !== "mixed" && (game.counts?.[difficulty] ?? 0) < length && <p className="mt-2 text-xs text-amber-200">Only {game.counts?.[difficulty] ?? 0} {DIFFICULTY_LABEL[difficulty]} questions in the bank – the game will be topped up from other levels.</p>}

        <Group label="Question timer" cols="grid-cols-2 sm:grid-cols-4">
          <Choice group="timer" value={15} current={timer} onChange={setTimer} title="15 seconds" icon={Timer} />
          <Choice group="timer" value={20} current={timer} onChange={setTimer} title="20 seconds" icon={Timer} />
          <Choice group="timer" value={30} current={timer} onChange={setTimer} title="30 seconds" icon={Timer} />
          <Choice group="timer" value={0} current={timer} onChange={setTimer} title="Unlimited" icon={InfinityIcon} desc="Trainer controlled" />
        </Group>
        <p className="mt-3 text-sm text-slate-400" data-testid="setup-timer-explainer">
          {timer ? "Timed: questions close when time runs out (or as soon as everyone has answered), the answer is revealed for 5 seconds, standings for 4 seconds, then the next question starts on its own."
            : "UNLIMITED TIME – TRAINER CONTROLLED: no countdown. You choose when to Close & Reveal Answer and when to move to the Next Question."}
        </p>

        <div className="mt-10 rounded-2xl border border-slate-800 bg-slate-900/70 p-5 text-sm text-slate-300">
          <p className="font-bold text-white mb-2">How coins work</p>
          <ul className="space-y-1 list-disc pl-5 text-slate-400">
            <li>Correct answer: 100 coins{timer ? " + up to 50 speed bonus" : ""}.</li>
            <li>Streak bonus: +25 for each extra correct answer in a row (max +100).</li>
            <li>Momentum: three correct answers in a row earn a boost (Hint, Second Chance, Streak Shield or +100 Coin Boost) for that player's next question. Boosts never change learning scores.</li>
            <li>Coins are virtual. Educational accuracy is tracked separately and privately.</li>
          </ul>
        </div>

        <button onClick={create} disabled={busy} className="mt-8 w-full sm:w-auto h-14 px-8 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-lg inline-flex items-center justify-center gap-2 disabled:opacity-50 active:scale-[0.98] transition-transform shadow-lg shadow-amber-500/30" data-testid="create-room-submit-button">
          {busy ? <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" /> : <><Rocket className="w-5 h-5" aria-hidden="true" /> Create room</>}
        </button>
      </main>
    </div>
  );
}
