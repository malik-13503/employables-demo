import { useState } from "react";
import { Link } from "react-router-dom";
import { Menu, X } from "lucide-react";
import { OfficialLogo } from "@/components/game/Brand";

const LINKS = [
  { href: "/#how", label: "How it works" },
  { href: "/games", label: "Games" },
  { href: "/#why", label: "Why it works" },
  { href: "/#organisations", label: "For organisations" },
  { href: "/join", label: "Join a game" },
];

const NavLink = ({ l, onClick }) =>
  l.href.startsWith("/#") ? (
    <a href={l.href} onClick={onClick} className="text-sm font-semibold text-slate-300 hover:text-white transition-colors" data-testid={`site-nav-${l.label.toLowerCase().replace(/\s+/g, "-")}`}>{l.label}</a>
  ) : (
    <Link to={l.href} onClick={onClick} className="text-sm font-semibold text-slate-300 hover:text-white transition-colors" data-testid={`site-nav-${l.label.toLowerCase().replace(/\s+/g, "-")}`}>{l.label}</Link>
  );

export const SiteNav = () => {
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-40 backdrop-blur-md bg-slate-950/80 border-b border-slate-800/80" data-testid="site-nav">
      <div className="max-w-6xl mx-auto px-5 sm:px-8 h-20 flex items-center gap-6">
        <Link to="/" aria-label="The Employables home" data-testid="site-nav-home"><OfficialLogo className="h-14" testId="site-nav-logo" eager /></Link>
        <nav className="hidden lg:flex items-center gap-6 flex-1" aria-label="Main">{LINKS.map((l) => <NavLink key={l.href} l={l} />)}</nav>
        <div className="hidden lg:flex items-center gap-3">
          <Link to="/trainer/login" className="text-sm font-semibold text-slate-300 hover:text-white border border-slate-700 hover:border-slate-500 rounded-full px-4 py-2" data-testid="trainer-login-link">Trainer sign in</Link>
          <Link to="/play" className="text-sm font-extrabold bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-full px-4 py-2" data-testid="site-nav-try-demo">Try the demo</Link>
        </div>
        <button className="lg:hidden ml-auto w-11 h-11 rounded-xl border border-slate-700 grid place-items-center" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label="Menu" data-testid="site-nav-menu-button">
          {open ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>
      {open && (
        <nav className="lg:hidden border-t border-slate-800 px-5 py-4 flex flex-col gap-4 bg-slate-950" aria-label="Mobile" data-testid="site-nav-mobile">
          {LINKS.map((l) => <NavLink key={l.href} l={l} onClick={() => setOpen(false)} />)}
          <Link to="/trainer/login" className="text-sm font-semibold text-slate-300" onClick={() => setOpen(false)} data-testid="site-nav-mobile-trainer">Trainer sign in</Link>
          <Link to="/play" className="text-center text-sm font-extrabold bg-amber-400 text-slate-950 rounded-full px-4 py-2.5" onClick={() => setOpen(false)} data-testid="site-nav-mobile-demo">Try the demo</Link>
        </nav>
      )}
    </header>
  );
};
