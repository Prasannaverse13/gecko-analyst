"use client";
import { useEffect, useRef } from "react";
import { motion, useReducedMotion } from "motion/react";
import { EASE, stagger } from "./ui";

export type LedgerItem = { id: string; label: string; value: string; endpoint: string };

/** Evidence ledger: numbered fact cards with mono endpoint lines. Hot and pinned cards get a lavender wash. */
export function Ledger({ items, hot, pin, onPin, loading, empty, title = "Evidence ledger", unit = "facts", footer }: {
  items: LedgerItem[]; hot?: string | null; pin?: string | null; onPin?: (id: string) => void; loading?: boolean; empty: string; title?: string; unit?: string; footer?: React.ReactNode;
}) {
  const rm = useReducedMotion();
  const box = useRef<HTMLDivElement>(null);
  const active = hot || pin;

  useEffect(() => {
    if (!active || !box.current) return;
    const el = box.current.querySelector<HTMLElement>(`[data-fid="${active}"]`);
    if (!el) return;
    const c = box.current;
    if (c.scrollHeight <= c.clientHeight + 2) return;
    c.scrollTo({ top: el.offsetTop - c.clientHeight / 2 + el.clientHeight / 2, behavior: rm ? "auto" : "smooth" });
  }, [active, rm]);

  return (
    <aside className="ledger" ref={box} aria-label={title}>
      <div className="ledger-in">
        <div className="ledger-head">
          <span className="idx" style={{ color: "var(--ink)" }}>{title}</span>
          <span className="idx">{items.length} {unit}</span>
        </div>
        {!items.length && !loading && <div className="empty" style={{ fontSize: 16 }}>{empty}</div>}
        {!items.length && loading && [0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="fcard skel" aria-hidden><span className="sk" style={{ width: 24 }} /><div className="stack" style={{ gap: 8 }}><span className="sk" style={{ width: "50%" }} /><span className="sk" style={{ width: "80%", height: 10 }} /></div><span className="sk" style={{ width: 48 }} /></div>
        ))}
        {items.map((f, i) => (
          <motion.div
            key={f.id}
            id={"fact-" + f.id}
            data-fid={f.id}
            className={"fcard" + (hot === f.id ? " hot" : "") + (pin === f.id ? " pinned hot" : "")}
            initial={rm ? { opacity: 0 } : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: rm ? 0.2 : 0.7, ease: EASE, delay: rm ? 0 : stagger(i) }}
            onClick={() => onPin?.(f.id)}
          >
            <div className="id">{f.id}</div>
            <div style={{ minWidth: 0 }}><div className="lb">{f.label}</div><div className="ep">{f.endpoint}</div></div>
            <div className="vl">{f.value}</div>
          </motion.div>
        ))}
        {footer}
      </div>
    </aside>
  );
}
