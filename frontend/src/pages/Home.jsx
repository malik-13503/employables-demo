import { Link } from "react-router-dom";
import { Smartphone, Monitor, BookOpen, ArrowRight } from "lucide-react";
import { Logo, TextSizeButton, Wheel } from "@/components/ui";

const Choice = ({ to, Icon, title, text, primary, testId }) => (
  <Link to={to} data-testid={testId}
    className={`group rounded-3xl border-[3px] p-5 sm:p-6 flex items-center gap-4 sm:gap-5 min-h-[8rem] transition-[background-color,border-color,box-shadow] shadow-card hover:shadow-lift ${primary ? "bg-brand border-brand text-white hover:bg-brand-dark" : "bg-white border-line-soft hover:border-brand"}`}>
    <span className={`hidden min-[400px]:grid place-items-center w-14 h-14 sm:w-16 sm:h-16 rounded-2xl shrink-0 ${primary ? "bg-white/15" : "bg-brand-tint"}`}>
      <Icon className={`w-9 h-9 ${primary ? "text-white" : "text-brand"}`} aria-hidden="true" />
    </span>
    <span className="flex-1 min-w-0">
      <span className="block font-bold text-[1.55rem] leading-tight">{title}</span>
      <span className={`block mt-1 text-[1.1rem] ${primary ? "text-white/90" : "text-ink-soft"}`}>{text}</span>
    </span>
    <ArrowRight className="w-8 h-8 shrink-0 transition-transform group-hover:translate-x-1" aria-hidden="true" />
  </Link>
);

export default function Home() {
  return (
    <div className="min-h-screen flex flex-col">
      <header className="max-w-3xl w-full mx-auto px-5 pt-5 flex items-center justify-between gap-3">
        <Logo className="h-14 sm:h-16" link={false} />
        <TextSizeButton />
      </header>
      <main className="flex-1 max-w-3xl w-full mx-auto px-5 py-6 sm:py-8">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-5 rise">
          <Wheel className="w-16 h-16 sm:w-24 sm:h-24 shrink-0" spin />
          <div>
            <h1 className="font-bold text-[2.3rem] sm:text-[2.8rem] leading-[1.1]">Interview Roulette</h1>
            <p className="mt-2 text-[1.25rem] text-ink-soft">A friendly quiz game that builds your confidence for job interviews.</p>
          </div>
        </div>
        <div className="mt-8 grid gap-4">
          <Choice to="/join" Icon={Smartphone} title="Join a game" text="I have a game code from the main screen" primary testId="home-join" />
          <Choice to="/host" Icon={Monitor} title="Host a game" text="Run a game for a group on a big screen" testId="home-host" />
          <Choice to="/practice" Icon={BookOpen} title="Practise on your own" text="10 questions, no time limit, at your own pace" testId="home-practice" />
        </div>
      </main>
      <footer className="max-w-3xl w-full mx-auto px-5 pb-6 text-ink-soft text-[1rem]">The Employables · Play. Learn. Level up.</footer>
    </div>
  );
}
