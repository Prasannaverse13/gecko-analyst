"use client";
import { useEffect, useMemo, useState } from "react";
import { Copy, Send } from "lucide-react";
import { Ledger } from "@/components/Ledger";
import { Reveal, CountUp } from "@/components/ui";
import { TypeField, rowsFromCandles } from "@/components/TypeField";
import { TokenSearch, type Found } from "@/components/TokenSearch";
import { MemoView } from "@/components/MemoView";
import { useAddress, useToast } from "@/components/AppShell";
import { useWallet } from "@/components/WalletProvider";
import { api, b64ToBytes, readNdjson, sha256Hex, solscanTx } from "@/lib/tx";
import { loadMemos, saveMemos, type SavedMemo } from "@/lib/store";

type Fact = { id: string; label: string; value: string; endpoint: string; kind: string };
type Call = { path: string; status: number; ms: number; source: string };
type Done = { mint: string; symbol: string; name: string; image: string | null; facts: Fact[]; gaps: string[]; score: { value: number; band: string; reasons: string[] }; calls: number; candles?: number[][] };

const bandColor = (b: string) => (b === "high" ? "var(--high)" : b === "medium" ? "var(--mid)" : "var(--low)");

export function Research() {
  const address = useAddress();
  const toast = useToast();
  const w = useWallet();
  const [token, setToken] = useState<Found | null>(null);
  const [running, setRunning] = useState(false);
  const [status, setStatus] = useState("");
  const [calls, setCalls] = useState<Call[]>([]);
  const [facts, setFacts] = useState<Fact[]>([]);
  const [memo, setMemo] = useState<{ text: string; mode: "ai" | "rules"; model: string | null; uncited: string[] } | null>(null);
  const [done, setDone] = useState<Done | null>(null);
  const [error, setError] = useState("");
  const [hot, setHot] = useState<string | null>(null);
  const [pin, setPin] = useState<string | null>(null);
  const [saved, setSaved] = useState<SavedMemo | null>(null);
  const [anchoring, setAnchoring] = useState(false);
  const [tgReady, setTgReady] = useState(false);

  const known = useMemo(() => new Set(facts.map((f) => f.id)), [facts]);

  async function run(t: Found) {
    setToken(t); setRunning(true); setError(""); setCalls([]); setFacts([]); setMemo(null); setDone(null); setSaved(null); setHot(null); setPin(null); setStatus("Starting");
    try {
      const res = await fetch("/api/analyst/research", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ mint: t.mint }) });
      await readNdjson(res, (e) => {
        if (e.type === "status") setStatus(e.text);
        else if (e.type === "call") setCalls((c) => [...c, e.call]);
        else if (e.type === "fact") setFacts((f) => [...f, e.fact]);
        else if (e.type === "memo") setMemo(e.memo);
        else if (e.type === "done") setDone(e.evidence);
        else if (e.type === "error") setError(e.error);
      });
    } catch (e: any) {
      setError(e.message);
    } finally {
      setRunning(false); setStatus("");
    }
  }

  async function save() {
    if (!memo || !done) return;
    const body = `${done.mint}\n${memo.text}\n${facts.map((f) => `${f.id}|${f.label}|${f.value}`).join("\n")}`;
    const hash = await sha256Hex(body);
    const m: SavedMemo = { id: hash.slice(0, 12), at: Date.now(), mint: done.mint, symbol: done.symbol, name: done.name, image: done.image, text: memo.text, mode: memo.mode, facts: facts.map(({ id, label, value, endpoint }) => ({ id, label, value, endpoint })), score: done.score.value, band: done.score.band, hash };
    try {
      await saveMemos(address, [m, ...(await loadMemos(address)).filter((x) => x.id !== m.id)]);
      setSaved(m);
      toast("Memo saved");
    } catch (e: any) { toast(e.message || "Could not save the memo", true); }
  }

  async function anchor() {
    if (!saved) return;
    setAnchoring(true);
    try {
      if (!w.address) await w.connect(true);
      const { tx } = await api<{ tx: string }>("/api/analyst/anchor", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ hash: saved.hash, mint: saved.mint }) });
      const sig = await w.signAndSendTransaction(b64ToBytes(tx));
      const next = { ...saved, anchor: sig };
      await saveMemos(address, [next, ...(await loadMemos(address)).filter((x) => x.id !== next.id)]);
      setSaved(next);
      toast("Memo hash written to Solana");
    } catch (e: any) {
      toast(e.message || "Could not anchor", true);
    } finally {
      setAnchoring(false);
    }
  }

  async function telegram() {
    if (!memo || !done) return;
    try {
      await api("/api/analyst/telegram", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: `Gecko Analyst: ${done.symbol}\nRisk ${done.score.value}/100 (${done.score.band})\n\n${memo.text}` }) });
      toast("Sent to Telegram");
    } catch (e: any) { toast(e.message, true); }
  }

  useEffect(() => {
    api<{ configured: boolean }>("/api/analyst/telegram").then((s) => setTgReady(!!s.configured)).catch(() => setTgReady(false));
  }, [address]);

  const rows = useMemo(() => (done?.candles && done.candles.length > 5 ? rowsFromCandles(done.candles) : null), [done]);
  const col = done ? bandColor(done.score.band) : "var(--ink)";

  return (
    <div className="cols">
      <div className="stack" style={{ gap: 28 }}>
        <Reveal>
          <span className="idx">01 · Research</span>
          <h1 className="display" style={{ margin: "10px 0 0" }}>Pick a token.<br /><em>Get a memo with proof.</em></h1>
        </Reveal>
        <Reveal delay={0.08}>
          <TokenSearch onPick={run} autoFocus />
          {token && <div className="idx" style={{ marginTop: 10 }}>Last run: <b style={{ color: "var(--ink)", fontWeight: 500 }}>{token.symbol}</b></div>}
        </Reveal>

        {running && !memo && (
          <div className="sheet memo-sheet" aria-busy="true">
            <div className="row" style={{ marginBottom: 16 }}><span className="spin" /><span className="idx">{status}</span></div>
            <div className="stack" style={{ gap: 12, maxWidth: 680 }}>
              <span className="sk" style={{ width: "30%", height: 12 }} />
              {[96, 100, 88, 94, 60].map((w, i) => <span key={i} className="sk" style={{ width: `${w}%`, height: 16 }} />)}
              <span className="sk" style={{ width: "30%", height: 12, marginTop: 14 }} />
              {[92, 100, 70].map((w, i) => <span key={i} className="sk" style={{ width: `${w}%`, height: 16 }} />)}
            </div>
            {calls.length > 0 && <div className="log" style={{ marginTop: 20 }}>{calls.slice(-5).map((c, i) => <div key={i}>{c.status || "ERR"} {c.path.slice(0, 90)} {c.source === "cache" ? "cache" : `${c.ms}ms`}</div>)}</div>}
          </div>
        )}

        {error && <div className="notice notice-error" role="alert">{error}</div>}

        {memo && done && (
          <Reveal>
            <article className="sheet memo-sheet">
              <div className="memo-head">
                {rows && <div style={{ marginBottom: 20 }}>
                  <div className="idx" style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}><span>Plate · {done.symbol} 7d hourly volume, hourly move</span><span>CoinGecko OHLCV</span></div>
                  <TypeField rows={rows} height={104} label={`Movable type field for ${done.symbol}: hourly volume and hourly price moves over seven days`} />
                </div>}
                <div className="row between" style={{ alignItems: "flex-end", flexWrap: "wrap", gap: 16 }}>
                  <div className="row" style={{ gap: 14 }}>
                    {done.image && <img className="tk" src={done.image} alt="" width={44} height={44} style={{ width: 44, height: 44 }} />}
                    <div>
                      <h2 className="h-head">{done.name} <span className="soft">{done.symbol}</span></h2>
                      <div className="idx" style={{ marginTop: 4 }}>{memo.mode === "ai" ? `Written by ${memo.model}` : "Rule based memo, no AI key set"} · {done.calls} CoinGecko calls</div>
                    </div>
                  </div>
                  <div style={{ minWidth: 200, color: col }} title="Gecko Analyst score. Our own calculation, not a CoinGecko metric.">
                    <div className="stat"><span className="stat-n"><CountUp value={done.score.value} /></span><span className="stat-u">/ 100 risk</span></div>
                    <div className="gauge" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={done.score.value} aria-label="Gecko Analyst score"><span style={{ width: `${done.score.value}%` }} /></div>
                    <div className="idx" style={{ textTransform: "none" }}>Gecko Analyst score, not a CoinGecko metric</div>
                  </div>
                </div>
              </div>
              <MemoView key={memo.text} text={memo.text} known={known} hot={hot} pin={pin} onHover={setHot} onPin={(id) => setPin((p) => (p === id ? null : id))} reveal />
              {memo.uncited.length > 0 && <div className="notice notice-warn" style={{ marginBottom: 12 }}>{memo.uncited.length} sentence(s) with numbers have no citation. Treat them with care.</div>}
              {done.gaps.length > 0 && <div className="notice notice-warn" style={{ marginBottom: 12 }}>Missing data: {done.gaps.join(" | ")}</div>}
              {done.score.reasons.length > 0 && (
                <div style={{ margin: "20px 0" }}>
                  <span className="idx">Why this score</span>
                  {done.score.reasons.map((r, i) => <div key={i} className="small" style={{ padding: "4px 0" }}>{r}</div>)}
                </div>
              )}
              <div className="row-wrap" style={{ marginTop: 8 }}>
                <button className="btn btn-ink" onClick={save} disabled={!!saved}>{saved ? "Saved" : "Save memo"}</button>
                <button className="btn" onClick={anchor} disabled={!saved || anchoring || !!saved?.anchor}>{saved?.anchor ? "Anchored" : anchoring ? "Waiting for wallet…" : "Anchor on Solana"}</button>
                {tgReady && <button className="btn btn-quiet" onClick={telegram}><Send className="icn" aria-hidden />Send to Telegram</button>}
                <button className="btn btn-quiet" onClick={() => { navigator.clipboard.writeText(memo.text); toast("Copied"); }}><Copy className="icn" aria-hidden />Copy</button>
              </div>
              {saved?.anchor && <div className="small" style={{ marginTop: 10 }}>Hash on chain: <a href={solscanTx(saved.anchor)} target="_blank" rel="noreferrer">view transaction</a></div>}
            </article>
          </Reveal>
        )}
        <span className="attr">Data from <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer">CoinGecko API</a>. The risk score is Gecko Analyst's own calculation.</span>
      </div>

      <Ledger
        items={facts}
        hot={hot}
        pin={pin}
        onPin={(id) => setPin((p) => (p === id ? null : id))}
        loading={running}
        empty="Facts appear here as the agent reads CoinGecko. Memo tags link back to them."
      />
    </div>
  );
}
