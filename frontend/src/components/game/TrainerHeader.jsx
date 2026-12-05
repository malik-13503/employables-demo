import { Link, NavLink } from "react-router-dom";
import { Wordmark } from "@/components/game/Brand";
import { LogOut } from "lucide-react";
import { useAuth } from "@/lib/auth";

const linkCls = ({ isActive }) => `text-sm font-semibold ${isActive ? "text-white" : "text-slate-300 hover:text-white"}`;

export const TrainerHeader = ({ children }) => {
  const { user, logout } = useAuth();
  return (
    <header className="sticky top-0 z-40 backdrop-blur-md bg-slate-950/80 border-b border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-20 flex items-center gap-4">
        <Wordmark size="md" to="/trainer" />
        <nav className="hidden sm:flex items-center gap-4 ml-2 no-print" aria-label="Trainer">
          <NavLink to="/trainer" end className={linkCls} data-testid="trainer-nav-games">Games</NavLink>
          <NavLink to="/trainer/reports" className={linkCls} data-testid="trainer-nav-reports">Reports</NavLink>
        </nav>
        <div className="flex-1 flex items-center justify-end gap-3 no-print">
          {children}
          <span className="hidden md:flex flex-col items-end leading-tight" data-testid="trainer-header-email">
            <span className="text-xs text-slate-200 font-semibold">{user?.name}</span>
            <span className="text-[11px] text-slate-500">{user?.branch ? `${user.branch.org_name} · ${user.branch.name}` : user?.role === "admin" ? "Platform administrator" : user?.email}</span>
          </span>
          <button onClick={logout} className="inline-flex items-center gap-1.5 rounded-full border border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:text-white hover:border-slate-500 transition-colors" data-testid="trainer-logout-button">
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" /> Sign out
          </button>
        </div>
      </div>
      <nav className="sm:hidden flex gap-5 px-4 pb-3 no-print" aria-label="Trainer mobile">
        <NavLink to="/trainer" end className={linkCls}>Games</NavLink>
        <NavLink to="/trainer/reports" className={linkCls}>Reports</NavLink>
      </nav>
    </header>
  );
};

export const LicenceBanner = ({ licence }) => {
  if (!licence || licence.status === "admin") return null;
  const tone = !licence.ok ? "border-rose-500/50 bg-rose-950/50 text-rose-100" : licence.days_left <= 30 ? "border-amber-400/50 bg-amber-500/10 text-amber-100" : "border-emerald-400/30 bg-emerald-500/10 text-emerald-100";
  return (
    <div className={`rounded-2xl border px-4 py-3 text-sm flex flex-wrap items-center gap-2 ${tone}`} role={licence.ok ? "status" : "alert"} data-testid="licence-banner" data-status={licence.status}>
      <span className="text-[11px] font-extrabold uppercase tracking-widest rounded-full bg-black/25 px-2 py-0.5">{licence.status === "active" ? "Licence active" : licence.status}</span>
      <span>{licence.message}</span>
      {!licence.ok && <Link to="/trainer/reports" className="underline ml-auto">View past reports</Link>}
    </div>
  );
};
