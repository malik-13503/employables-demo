import { useCallback, useEffect, useRef, useState } from "react";

// ---------------------------------------------------------------- text size
export const TEXT_SIZES = [
  { id: "standard", label: "Standard" },
  { id: "large", label: "Large" },
  { id: "xlarge", label: "Extra large" },
];

export function useTextSize() {
  const [size, setSizeState] = useState(() => document.documentElement.getAttribute("data-text") || "standard");
  const setSize = useCallback((s) => {
    if (s === "standard") document.documentElement.removeAttribute("data-text");
    else document.documentElement.setAttribute("data-text", s);
    try { localStorage.setItem("ir_text_size", s); } catch { /* private mode */ }
    setSizeState(s);
  }, []);
  return [size, setSize];
}

// ---------------------------------------------------------------- read aloud
const canSpeak = typeof window !== "undefined" && "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;

function britishVoice() {
  const voices = window.speechSynthesis.getVoices();
  return voices.find((v) => v.lang === "en-GB" && /natural|google|serena|daniel|libby|sonia/i.test(v.name))
    || voices.find((v) => v.lang === "en-GB") || voices.find((v) => v.lang?.startsWith("en")) || null;
}

/** Reads text out loud with the device's own voice (nothing is sent anywhere). */
export function useSpeech() {
  const [speaking, setSpeaking] = useState(false);
  const current = useRef(null);
  useEffect(() => () => { if (canSpeak && current.current) window.speechSynthesis.cancel(); }, []);
  const stop = useCallback(() => {
    if (!canSpeak) return;
    window.speechSynthesis.cancel();
    current.current = null;
    setSpeaking(false);
  }, []);
  const speak = useCallback((text) => {
    if (!canSpeak) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const v = britishVoice();
    if (v) u.voice = v;
    u.lang = v?.lang || "en-GB";
    u.rate = 0.9;
    u.onend = u.onerror = () => { if (current.current === u) { current.current = null; setSpeaking(false); } };
    current.current = u;
    setSpeaking(true);
    window.speechSynthesis.speak(u);
  }, []);
  return { canSpeak, speaking, speak, stop };
}

// ---------------------------------------------------------------- gentle chime for the host screen
let ctx;
export function chime(kind = "open") {
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === "suspended") ctx.resume();
    if (kind === "spin") {
      // soft ticks that slow down, like a wheel coming to rest
      let t = ctx.currentTime;
      for (let i = 0; i < 22; i++) {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = "triangle"; o.frequency.value = 1100;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.06, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
        o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.06);
        t += 0.045 + i * i * 0.0006;
      }
      return;
    }
    const notes = kind === "reveal" ? [659.25, 880] : kind === "end" ? [523.25, 659.25, 783.99, 1046.5] : [523.25, 783.99];
    notes.forEach((f, i) => {
      const t = ctx.currentTime + i * 0.16;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "sine";
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.18, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + 0.65);
    });
  } catch { /* sound is optional */ }
}
