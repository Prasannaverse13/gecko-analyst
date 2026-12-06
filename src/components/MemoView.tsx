"use client";
import { Fragment, useEffect, useMemo, useState } from "react";
import { useReducedMotion } from "motion/react";

type Props = {
  text: string;
  known: Set<string>;
  hot?: string | null;
  pin?: string | null;
  onHover?: (id: string | null) => void;
  onPin?: (id: string) => void;
  /** Write the memo word by word with a blinking caret. */
  reveal?: boolean;
  onRevealDone?: () => void;
};

const CARET = "\u0000";

/** Renders a memo with live citation tags like [F3]. Unknown tags show dashed red. */
export function MemoView({ text, known, hot, pin, onHover, onPin, reveal, onRevealDone }: Props) {
  const rm = useReducedMotion();
  const tokens = useMemo(() => text.split(/(\s+)/), [text]);
  const total = useMemo(() => tokens.filter((t) => t && !/^\s+$/.test(t)).length, [tokens]);
  const animate = !!reveal && !rm;
  const [n, setN] = useState(animate ? 0 : total);

  useEffect(() => {
    if (!animate) { setN(total); return; }
    setN(0);
    let i = 0;
    const iv = setInterval(() => {
      i += 1;
      setN(i);
      if (i >= total) { clearInterval(iv); onRevealDone?.(); }
    }, 22);
    return () => clearInterval(iv);
  }, [animate, total, text]); // eslint-disable-line react-hooks/exhaustive-deps

  const typing = animate && n < total;
  const shown = useMemo(() => {
    if (n >= total) return text;
    let c = 0;
    const out: string[] = [];
    for (const t of tokens) {
      if (t && !/^\s+$/.test(t)) { if (c >= n) break; c++; }
      out.push(t);
    }
    return out.join("");
  }, [n, total, tokens, text]) + (typing ? CARET : "");

  const inline = (s: string, k: string) =>
    s.split(/(\[F\d+\]|\u0000)/g).map((part, i) => {
      if (part === CARET) return <span key={k + i} className="caret" aria-hidden />;
      const m = part.match(/^\[(F\d+)\]$/);
      if (!m) return <Fragment key={k + i}>{part}</Fragment>;
      const id = m[1];
      const ok = known.has(id);
      return (
        <button
          key={k + i}
          className={"cite" + (ok ? "" : " bad") + (hot === id ? " hot" : "") + (pin === id ? " pinned" : "")}
          title={ok ? `Show ${id} in the evidence ledger. Click to pin.` : "No such fact"}
          aria-label={ok ? `Fact ${id}` : `Unknown fact ${id}`}
          aria-pressed={ok ? pin === id : undefined}
          onMouseEnter={() => ok && onHover?.(id)}
          onMouseLeave={() => ok && onHover?.(null)}
          onFocus={() => ok && onHover?.(id)}
          onBlur={() => ok && onHover?.(null)}
          onClick={() => ok && onPin?.(id)}
        >
          {id}
        </button>
      );
    });

  // Group lines into sections. The "Analyst view" section sits in the charcoal chapter.
  type Sec = { title: string | null; nodes: React.ReactNode[] };
  const secs: Sec[] = [{ title: null, nodes: [] }];
  let bullets: string[] = [];
  const cur = () => secs[secs.length - 1];
  const flush = (i: number) => {
    if (bullets.length) { cur().nodes.push(<ul key={"u" + i}>{bullets.map((b, j) => <li key={j}>{inline(b, `b${i}${j}`)}</li>)}</ul>); bullets = []; }
  };
  const lines = shown.split("\n");
  lines.forEach((raw, i) => {
    const line = raw.trim();
    if (!line) { flush(i); return; }
    if (/^#{1,3}\s/.test(line)) { flush(i); secs.push({ title: line.replace(/^#{1,3}\s/, ""), nodes: [] }); return; }
    if (/^[-*]\s/.test(line)) { bullets.push(line.replace(/^[-*]\s/, "")); return; }
    flush(i);
    cur().nodes.push(<p key={i}>{inline(line, `p${i}`)}</p>);
  });
  flush(lines.length);

  return (
    <div className="memo" aria-live="off">
      {secs.filter((s) => s.title || s.nodes.length).map((s, i) => {
        const chapter = s.title && /analyst view/i.test(s.title);
        const body = (
          <>
            {s.title && <h3>{s.title}</h3>}
            {s.nodes}
          </>
        );
        return chapter ? <section key={i} className="chapter">{body}</section> : <section key={i}>{body}</section>;
      })}
    </div>
  );
}
