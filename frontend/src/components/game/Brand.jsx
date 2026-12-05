import { Link } from "react-router-dom";

export const LOGO_SRC = "/employables-logo.jpg";

export const OfficialLogo = ({ className = "h-12", testId = "official-logo", eager = false }) => (
  <span className={`inline-flex shrink-0 rounded-xl bg-white p-1 shadow-lg shadow-black/30 ring-1 ring-white/40 ${className}`} data-testid={testId}>
    <img src={LOGO_SRC} alt="The Employables – official logo" className="h-full w-auto object-contain" style={{ aspectRatio: "3 / 2" }}
      loading={eager ? "eager" : "lazy"} decoding="async" />
  </span>
);

export const Wordmark = ({ size = "md", to = "/" }) => {
  const h = size === "lg" ? "h-24 sm:h-32" : size === "sm" ? "h-10 sm:h-11" : "h-14 sm:h-16";
  return (
    <Link to={to} className="inline-flex items-center gap-3" data-testid="brand-wordmark" aria-label="The Employables home">
      <OfficialLogo className={h} testId="header-logo" eager />
    </Link>
  );
};
