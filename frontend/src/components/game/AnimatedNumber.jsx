import { useEffect, useRef, useState } from "react";
import { animate, useReducedMotion } from "framer-motion";

export const AnimatedNumber = ({ value, className = "", testId }) => {
  const [shown, setShown] = useState(value);
  const prev = useRef(value);
  const reduce = useReducedMotion();

  useEffect(() => {
    if (reduce || prev.current === value) { setShown(value); prev.current = value; return undefined; }
    const ctrl = animate(prev.current, value, { duration: 0.9, ease: "easeOut", onUpdate: (v) => setShown(Math.round(v)) });
    prev.current = value;
    return () => ctrl.stop();
  }, [value, reduce]);

  return <span className={`font-num ${className}`} data-testid={testId}>{shown.toLocaleString("en-GB")}</span>;
};
