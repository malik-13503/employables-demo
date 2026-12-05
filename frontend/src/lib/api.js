// Same-origin API. Every write carries a site header the server checks, so other websites can't drive a game.
const HEADERS = { "X-Requested-With": "employables", "Content-Type": "application/json" };

export async function api(path, { method = "GET", body, headers = {} } = {}) {
  let res;
  try {
    res = await fetch(`/api${path}`, { method, headers: { ...HEADERS, ...headers }, body: body ? JSON.stringify(body) : undefined });
  } catch {
    throw new Error("We can't reach the game right now. Please check your internet connection and try again.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const d = data?.detail;
    throw new Error(typeof d === "string" ? d : "Something went wrong. Please try again.");
  }
  return data;
}

// Players get a room-only token (no personal data) so a refresh or a dropped signal never loses their place.
const playerKey = (code) => `ir_player_${code.toUpperCase()}`;
export const getPlayer = (code) => { try { return JSON.parse(localStorage.getItem(playerKey(code)) || "null"); } catch { return null; } };
export const setPlayer = (code, p) => localStorage.setItem(playerKey(code), JSON.stringify(p));
export const clearPlayer = (code) => localStorage.removeItem(playerKey(code));

// The host token proves this screen created the game. Kept on this device only.
const hostKey = (code) => `ir_host_${code.toUpperCase()}`;
export const getHostToken = (code) => localStorage.getItem(hostKey(code));
export const setHostToken = (code, t) => localStorage.setItem(hostKey(code), t);
export const hostApi = (code, action, { method = "POST", body } = {}) =>
  api(`/host/rooms/${code}/${action}`, { method, body, headers: { "X-Host-Token": getHostToken(code) || "" } });

export const joinUrl = () => `${window.location.host}/join`;
export const joinLink = (code) => `${window.location.origin}/join/${code}`;

export const ordinal = (n) => {
  const s = ["th", "st", "nd", "rd"], v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
};

export const LEVEL_LABEL = { mixed: "Mixed levels", foundation: "Easier", intermediate: "Medium", advanced: "Harder" };
export const paceLabel = (t) => (t ? `${t} seconds per question` : "The host moves on when everyone's ready");

export const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
