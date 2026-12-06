"use client";
import { animate, motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";

export const EASE = [0.2, 0.7, 0.1, 1] as const;

/** Enter: opacity and y 12px over 700ms. Reduced motion: opacity only. */
export function Reveal({ children, delay = 0, className, style }: { children: React.ReactNode; delay?: number; className?: string; style?: React.CSSProperties }) {
  const rm = useReducedMotion();
  return (
    <motion.div className={className} style={style} initial={rm ? { opacity: 0 } : { opacity: 0, y: 12 }} animate={rm ? { opacity: 1 } : { opacity: 1, y: 0 }} transition={{ duration: rm ? 0.2 : 0.7, ease: EASE, delay: rm ? 0 : delay }}>
      {children}
    </motion.div>
  );
}

/** Stagger of 60ms per item, no delay past the tenth. */
export const stagger = (i: number) => (i < 10 ? i * 0.06 : 0);

export function CountUp({ value, format = (n: number) => String(Math.round(n)) }: { value: number; format?: (n: number) => string }) {
  const rm = useReducedMotion();
  const [shown, setShown] = useState(rm ? value : 0);
  const prev = useRef(0);
  useEffect(() => {
    if (rm) { setShown(value); prev.current = value; return; }
    const c = animate(prev.current, value, { duration: 0.6, ease: EASE, onUpdate: (v) => setShown(v) });
    prev.current = value;
    return () => c.stop();
  }, [value, rm]);
  return <span className="num">{format(shown)}</span>;
}
