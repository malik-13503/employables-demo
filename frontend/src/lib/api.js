import axios from "axios";

// Same-origin API. Trainer sessions use a secure httpOnly cookie set by the server –
// no tokens are kept in localStorage (the prototype stored them there).
export const API = "/api";
const headers = { "X-Requested-With": "employables" };

export const trainerApi = axios.create({ baseURL: API, headers, withCredentials: true });
export const publicApi = axios.create({ baseURL: API, headers });

// Participants get a short-lived, room-only token (no personal data) so they can rejoin after a refresh.
const playerKey = (code) => `emp_player_${code.toUpperCase()}`;
export const getPlayer = (code) => {
  try { return JSON.parse(sessionStorage.getItem(playerKey(code)) || localStorage.getItem(playerKey(code)) || "null"); } catch { return null; }
};
export const setPlayer = (code, p) => { const v = JSON.stringify(p); sessionStorage.setItem(playerKey(code), v); localStorage.setItem(playerKey(code), v); };
export const clearPlayer = (code) => { sessionStorage.removeItem(playerKey(code)); localStorage.removeItem(playerKey(code)); };
export const playerHeaders = (code) => ({ "X-Player-Token": getPlayer(code)?.token || "" });

export function formatError(e) {
  const detail = e?.response?.data?.detail;
  if (detail == null) return e?.message === "Network Error" ? "Can't reach the server – check your connection." : e?.message || "Something went wrong. Please try again.";
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) return detail.map((d) => d?.msg || JSON.stringify(d)).join(" ");
  return detail.msg || String(detail);
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  }
}

export async function downloadFile(url, params, filename) {
  const r = await trainerApi.get(url, { params, responseType: "blob" });
  const href = URL.createObjectURL(r.data);
  const a = document.createElement("a");
  a.href = href;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(href);
}

export const joinLink = (code) => `${window.location.origin}/join/${code}`;

export const invitationText = (code, title) =>
  `You're invited to play THE EMPLOYABLES!\nPlay. Learn. Level Up.\n\nGame: ${title}\nRoom code: ${code}\nJoin here: ${joinLink(code)}\n\nOpen the link on your phone, tablet or computer, choose a nickname and you're in. No download or account needed.`;

export const DIFFICULTY_LABEL = { foundation: "Foundation", intermediate: "Intermediate", advanced: "Advanced", mixed: "Mixed" };
export const timerLabel = (t) => (t ? `${t} seconds` : "Unlimited – trainer controlled");
export const fmtDate = (s) => (s ? new Date(s).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "–");
export const fmtDateTime = (s) => (s ? new Date(s).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "–");
