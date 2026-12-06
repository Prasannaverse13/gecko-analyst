"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { Ledger } from "@/components/Ledger";
import { MemoView } from "@/components/MemoView";
import { TypeField, rowsFromCandles } from "@/components/TypeField";
import type { Sample } from "@/lib/sample";

const bandColor = (b: string) => (b === "high" ? "var(--high)" : b === "medium" ? "var(--mid)" : "var(--low)");

/** Read only view of the cached sample memo. Same memo, citations and evidence ledger as a real research run. */
export function SampleView({ s }: { s: Sample }) {
  const [hot, setHot] = useState<string | null>(null);
  const [pin, setPin] = useState<string | null>(null);
  const known = useMemo(() => new Set(s.facts.map((f) => f.id)), [s.facts]);
  const rows = useMemo(() => (s.candles.length > 5 ? rowsFromCandles(s.candles) : null), [s.candles]);
  const col = bandColor(s.score.band);
  return (
    <div className="cols">
      <div className="stack" style={{ gap: 28 }}>
        <div>
          <span className="idx">Sample memo · no wallet needed</span>
          <h1 className="display" style={{ margin: "10px 0 0" }}>A full memo, <em>every claim cited.</em></h1>
          <p className="small" style={{ maxWidth: 640 }}>
            This memo for {s.name} was generated from live CoinGecko data and cached for up to six hours (built {new Date(s.at).toUTCString()}). Hover or click a tag like F3 to see the exact endpoint and value behind it. <Link href="/">Sign in with MetaMask</Link> to research any token, save memos and anchor a hash on Solana.
          </p>
        </div>
        <article className="sheet memo-sheet">
          <div className="memo-head">
            {rows && <div style={{ marginBottom: 20 }}>
              <div className="idx" style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}><span>Plate · {s.symbol} 7d hourly volume, hourly move</span><span>CoinGecko OHLCV</span></div>
              <TypeField rows={rows} height={104} label={`Movable type field for ${s.symbol}: hourly volume and hourly price moves over seven days`} />
            </div>}
            <div className="row between" style={{ alignItems: "flex-end", flexWrap: "wrap", gap: 16 }}>
              <div className="row" style={{ gap: 14 }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {s.image && <img className="tk" src={s.image} alt="" width={44} height={44} style={{ width: 44, height: 44 }} />}
                <div>
                  <h2 className="h-head">{s.name} <span className="soft">{s.symbol}</span></h2>
                  <div className="idx" style={{ marginTop: 4 }}>{s.memo.mode === "ai" ? `Written by ${s.memo.model}` : "Rule based memo, no AI key set"} · {s.calls} CoinGecko calls</div>
                </div>
              </div>
              <div style={{ minWidth: 200, color: col }} title="Gecko Analyst score. Our own calculation, not a CoinGecko metric.">
                <div className="stat"><span className="stat-n">{s.score.value}</span><span className="stat-u">/ 100 risk</span></div>
                <div className="gauge" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={s.score.value} aria-label="Gecko Analyst score"><span style={{ width: `${s.score.value}%` }} /></div>
                <div className="idx" style={{ textTransform: "none" }}>Gecko Analyst score, not a CoinGecko metric</div>
              </div>
            </div>
          </div>
          <MemoView text={s.memo.text} known={known} hot={hot} pin={pin} onHover={setHot} onPin={(id) => setPin((p) => (p === id ? null : id))} />
          {s.memo.uncited.length > 0 && <div className="notice notice-warn" style={{ marginBottom: 12 }}>{s.memo.uncited.length} sentence(s) with numbers have no citation. Treat them with care.</div>}
          {s.gaps.length > 0 && <div className="notice notice-warn" style={{ marginBottom: 12 }}>Missing data: {s.gaps.join(" | ")}</div>}
          {s.score.reasons.length > 0 && (
            <div style={{ margin: "20px 0" }}>
              <span className="idx">Why this score</span>
              {s.score.reasons.map((r, i) => <div key={i} className="small" style={{ padding: "4px 0" }}>{r}</div>)}
            </div>
          )}
        </article>
        <span className="attr">Data from <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer">CoinGecko API</a>. The risk score is Gecko Analyst's own calculation.</span>
      </div>
      <Ledger items={s.facts} hot={hot} pin={pin} onPin={(id) => setPin((p) => (p === id ? null : id))} empty="No facts." />
    </div>
  );
}
