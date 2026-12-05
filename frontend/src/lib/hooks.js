import { useCallback, useEffect, useRef, useState } from "react";

export function usePoll(fetcher, interval = 900, key = "") {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const ref = useRef(fetcher);
  ref.current = fetcher;

  const refresh = useCallback(async () => {
    try {
      const d = await ref.current();
      setData(d);
      setError(null);
    } catch (e) {
      setError(e);
    }
  }, []);

  useEffect(() => {
    let alive = true;
    let timer;
    const loop = async () => {
      await refresh();
      if (alive) timer = setTimeout(loop, interval);
    };
    loop();
    return () => { alive = false; clearTimeout(timer); };
  }, [key, interval, refresh]);

  return { data, error, refresh, setData };
}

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
    const id = setInterval(() => {
      if (endRef.current) setLeft(Math.max(0, endRef.current - Date.now()));
    }, 100);
    return () => clearInterval(id);
  }, [paused]);

  return left;
}
