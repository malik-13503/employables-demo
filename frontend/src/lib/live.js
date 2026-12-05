import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Live connection to a room. The server pushes a fresh state whenever anything changes,
 * so every screen updates instantly (the prototype polled the server every 900 ms instead).
 * Reconnects automatically if a phone locks or the Wi-Fi drops, and resumes where it left off.
 */
export function useRoomSocket(code, { role = "player", token } = {}) {
  const [state, setState] = useState(null);
  const [status, setStatus] = useState("connecting");
  const [fatal, setFatal] = useState(null);
  const [lastError, setLastError] = useState(null);
  const wsRef = useRef(null);

  useEffect(() => {
    if (!code || (role === "player" && !token)) return undefined;
    let alive = true;
    let retry = 0;
    let timer;
    let ping;
    const connect = () => {
      const proto = window.location.protocol === "https:" ? "wss" : "ws";
      const ws = new WebSocket(`${proto}://${window.location.host}/ws/rooms/${code}${role === "trainer" ? "?role=trainer" : ""}`);
      wsRef.current = ws;
      ws.onopen = () => {
        retry = 0;
        if (role === "player") ws.send(JSON.stringify({ type: "hello", token }));
        ping = setInterval(() => ws.readyState === 1 && ws.send(JSON.stringify({ type: "ping", t: Date.now() })), 20000);
      };
      ws.onmessage = (ev) => {
        const m = JSON.parse(ev.data);
        if (m.type === "state") { setState(m); setStatus("live"); }
        else if (m.type === "error") {
          if (m.code) setFatal(m);
          else setLastError({ message: m.message, at: Date.now() });
        }
      };
      ws.onclose = (ev) => {
        clearInterval(ping);
        if (!alive) return;
        if ([4401, 4403, 4404].includes(ev.code)) { setStatus("closed"); return; }
        setStatus("reconnecting");
        timer = setTimeout(connect, Math.min(8000, 500 * 2 ** retry++));
      };
    };
    connect();
    const onVis = () => { if (document.visibilityState === "visible" && wsRef.current?.readyState > 1) { clearTimeout(timer); connect(); } };
    document.addEventListener("visibilitychange", onVis);
    return () => { alive = false; clearTimeout(timer); clearInterval(ping); document.removeEventListener("visibilitychange", onVis); wsRef.current?.close(); };
  }, [code, role, token]);

  const send = useCallback((msg) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === 1) { ws.send(JSON.stringify(msg)); return true; }
    return false;
  }, []);

  return { state, setState, status, fatal, lastError, send };
}
