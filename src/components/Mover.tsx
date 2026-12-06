"use client";
import { Fragment, useMemo, useState } from "react";
import { TokenSearch, type Found } from "@/components/TokenSearch";
import { Ledger } from "@/components/Ledger";
import { Reveal } from "@/components/ui";
import { api } from "@/lib/tx";

type Res = { mode: "ai" | "rules"; text: string; moves: { id: string; at: string; changePct: number; volumeUsd: number; volumeVsAvg: number | null }[]; facts: Record<string, { id: string; label: string; value: string }>; trace: { name: string; ok: boolean }[] };
const ASKS = ["Why did it move today?", "What was the biggest move this week and what drove it?", "Is the volume healthy or thin?", "Are buyers or sellers in control?"];

export function Mover() {
  const [token, setToken] = useState<Found | null>(null);
  const [q, setQ] = useState(ASKS[0]);
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<Res | null>(null);
  const [err, setErr] = useState("");
  const [hot, setHot] = useState<string | null>(null);
  const [pin, setPin] = useState<string | null>(null);

  async function go(question = q) {
    if (!token) { setErr("Pick a token first."); return; }
    setBusy(true); setErr(""); setRes(null); setHot(null); setPin(null);
    try { setRes(await api<Res>("/api/analyst/ask", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ question, mint: token.mint }) })); }
    catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }

  // Ledger: the hourly moves (M1...) and every fact the answer cites (F...).
  const items = useMemo(() => {
    if (!res) return [];
    const mv = res.moves.map((m) => ({ id: m.id, label: `${m.at} · ${m.changePct > 0 ? "+" : ""}${m.changePct}%`, value: `${m.volumeVsAvg ?? "n/a"}x vol`, endpoint: `GET /onchain/networks/solana/pools/{top_pool}/ohlcv/hour` }));
    const cited = [...new Set([...res.text.matchAll(/\[(F\d+)\]/g)].map((m) => m[1]))].filter((id) => res.facts[id]).map((id) => ({ id, label: res.facts[id].label, value: res.facts[id].value, endpoint: "GET /onchain/networks/solana/tokens/{mint}" }));
    return [...mv, ...cited];
  }, [res]);
  const known = useMemo(() => new Set(items.map((i) => i.id)), [items]);
  const togglePin = (id: string) => setPin((p) => (p === id ? null : id));

  const tag = (s: string, k: string) =>
    s.split(/(\[[FM]\d+\])/g).map((part, i) => {
      const m = part.match(/^\[([FM]\d+)\]$/);
      if (!m) return <Fragment key={k + i}>{part}</Fragment>;
      const id = m[1], ok = known.has(id);
      return (
        <button key={k + i} className={"cite" + (ok ? "" : " bad") + (hot === id ? " hot" : "") + (pin === id ? " pinned" : "")} aria-pressed={ok ? pin === id : undefined} aria-label={`Source ${id}`}
          onMouseEnter={() => ok && setHot(id)} onMouseLeave={() => ok && setHot(null)} onFocus={() => ok && setHot(id)} onBlur={() => ok && setHot(null)} onClick={() => ok && togglePin(id)}>{id}</button>
      );
    });

  return (
    <div className="cols">
      <div className="stack" style={{ gap: 28 }}>
        <Reveal>
          <span className="idx">02 · Why it moved</span>
          <h1 className="display" style={{ margin: "10px 0 0" }}>Ask the agent.<br /><em>It reads the data first.</em></h1>
        </Reveal>
        <Reveal delay={0.08} className="sheet pad stack">
          {token ? (
            <div className="row"><b style={{ fontFamily: "var(--serif)", fontSize: 26, fontWeight: 400 }}>{token.symbol}</b><span className="small">{token.name}</span><div style={{ flex: 1 }} /><button className="btn btn-quiet" onClick={() => setToken(null)}>Change</button></div>
          ) : <TokenSearch onPick={setToken} autoFocus />}
          <div className="row-wrap">{ASKS.map((a) => <button key={a} className={"tag-btn" + (q === a ? " on" : "")} aria-pressed={q === a} onClick={() => setQ(a)}>{a}</button>)}</div>
          <textarea className="textarea" aria-label="Your question" value={q} onChange={(e) => setQ(e.target.value)} maxLength={500} />
          <button className="btn btn-ink btn-lg" onClick={() => go()} disabled={busy}>{busy ? "Reading CoinGecko…" : "Ask"}</button>
        </Reveal>
        {err && <div className="notice notice-error" role="alert">{err}</div>}
        {busy && (
          <div className="sheet memo-sheet" aria-busy="true">
            <div className="stack" style={{ gap: 12, maxWidth: 680 }}>{[96, 100, 84, 92, 55].map((w, i) => <span key={i} className="sk" style={{ width: `${w}%`, height: 16 }} />)}</div>
          </div>
        )}
        {res && (
          <Reveal>
            <article className="sheet memo-sheet">
              <div className="idx" style={{ marginBottom: 14 }}>{res.mode === "ai" ? "Agent answer" : "Rule based answer"}{res.trace.length ? ` after ${res.trace.length} tool calls` : ""}</div>
              <div className="memo">{res.text.split("\n").map((l, i) => <p key={i}>{tag(l, `l${i}`)}</p>)}</div>
            </article>
          </Reveal>
        )}
        <span className="attr">Data from <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer">CoinGecko API</a>. CoinGecko data cannot see news.</span>
      </div>
      <Ledger items={items} hot={hot} pin={pin} onPin={togglePin} loading={busy} title="Evidence ledger" unit="entries" empty="Moves the agent read appear here, tagged M1, M2 and so on, with the facts it cites." />
    </div>
  );
}
