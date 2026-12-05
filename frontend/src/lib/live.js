import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Live connection to a game. The server pushes a fresh view whenever anything changes, so every screen
 * updates instantly. Reconnects by itself if a phone locks or the Wi-Fi drops, and carries on where it left off.
 */
export function useRoomSocket(code, { token, hostToken } = {}) {
  const [state, setState] = useState(null);
  const [status, setStatus] = useState("connecting");
  const [fatal, setFatal] = useState(null);
  const [lastError, setLastError] = useState(null);
  const wsRef = useRef(null);

  useEffect(() => {
    if (!code || (!token && !hostToken)) return undefined;
    let alive = true;
    let retry = 0;
    let timer;
    let ping;
    const connect = () => {
      const proto = window.location.protocol === "https:" ? "wss" : "ws";
      const ws = new WebSocket(`${proto}://${window.location.host}/ws/rooms/${code}`);
      wsRef.current = ws;
      ws.onopen = () => {
        retry = 0;
        ws.send(JSON.stringify(hostToken ? { type: "hello", host_token: hostToken } : { type: "hello", token }));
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
  }, [code, token, hostToken]);

  const send = useCallback((msg) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === 1) { ws.send(JSON.stringify(msg)); return true; }
    return false;
  }, []);

  return { state, status, fatal, lastError, send };
}

/** Smooth local countdown between server updates. */
export function useCountdown(remainingMs, paused) {
  const [left, setLeft] = useState(remainingMs);
  const endRef = useRef(null);
  useEffect(() => {
    if (remainingMs == null) { endRef.current = null; setLeft(null); return; }
    endRef.current = Date.now() + remainingMs;
    setLeft(remainingMs);
  }, [remainingMs]);
  useEffect(() => {
    if (paused) return undefined;
    const id = setInterval(() => { if (endRef.current) setLeft(Math.max(0, endRef.current - Date.now())); }, 200);
    return () => clearInterval(id);
  }, [paused]);
  return left;
}
