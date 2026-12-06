// Evidence collection. Every fact has an id (F1, F2 ...) and the CoinGecko endpoint that produced it.
// The memo may only cite these ids. Scores and verdicts here are Gecko Analyst's own, not CoinGecko's.
import "server-only";
import { cgGet, cgRecorder, tokenInfo, tokenWithPools, topHolders, tokenTrades, poolOhlcv, n, type CgEvent } from "@/lib/cg";

export type Fact = { id: string; label: string; value: string; raw: number | string | null; endpoint: string; kind: "market" | "safety" | "holders" | "flow" | "chart" };
export type Evidence = {
  mint: string;
  symbol: string;
  name: string;
  image: string | null;
  facts: Fact[];
  calls: CgEvent[];
  gaps: string[];
  score: { value: number; band: "low" | "medium" | "high"; reasons: string[] };
  candles: number[][];
  topPool: string | null;
};

const fmtUsd = (v: number | null) =>
  v === null ? "n/a" : Math.abs(v) >= 1000 ? "$" + Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 2 }).format(v) : "$" + v.toPrecision(4);
const fmtPct = (v: number | null) => (v === null ? "n/a" : `${v > 0 ? "+" : ""}${v.toFixed(2)}%`);

export async function gatherEvidence(mint: string, emit: (e: Record<string, unknown>) => void = () => {}): Promise<Evidence> {
  const calls: CgEvent[] = [];
  const gaps: string[] = [];
  const facts: Fact[] = [];
  let seq = 0;
  const ev: { candles: number[][]; topPool: string | null; symbol: string; name: string; image: string | null } = { candles: [], topPool: null, symbol: "?", name: "", image: null };
  const add = (label: string, value: string, raw: number | string | null, endpoint: string, kind: Fact["kind"]) => {
    const f = { id: `F${++seq}`, label, value, raw, endpoint, kind };
    facts.push(f);
    emit({ type: "fact", fact: f });
  };

  await cgRecorder.run((e) => { calls.push(e); emit({ type: "call", call: e }); }, async () => {
    const [info, market, holders, trades] = await Promise.all([
      cgGet0(() => tokenInfo(mint), "token info", gaps),
      cgGet0(() => tokenWithPools(mint), "token market", gaps),
      cgGet0(() => topHolders(mint, 10), "top holders", gaps),
      cgGet0(() => tokenTrades(mint), "recent trades", gaps),
    ]);
    const ep = (p: string) => `GET /onchain/networks/solana/${p}`;
    if (market) {
      add("Price", fmtUsd(market.priceUsd), market.priceUsd, ep(`tokens/${mint}`), "market");
      add("Market cap", fmtUsd(market.marketCapUsd), market.marketCapUsd, ep(`tokens/${mint}`), "market");
      add("FDV", fmtUsd(market.fdvUsd), market.fdvUsd, ep(`tokens/${mint}`), "market");
      add("Total liquidity", fmtUsd(market.reserveUsd), market.reserveUsd, ep(`tokens/${mint}`), "market");
      add("24h volume", fmtUsd(market.volume24h), market.volume24h, ep(`tokens/${mint}`), "market");
      const tp = market.pools[0];
      if (tp) {
        add("Top pool", `${tp.name} on ${tp.dex}`, tp.address, ep(`tokens/${mint}?include=top_pools`), "market");
        add("Top pool 24h change", fmtPct(tp.change24h), tp.change24h, ep(`tokens/${mint}?include=top_pools`), "market");
        add("Top pool buys vs sells 24h", `${tp.buys24h ?? "n/a"} buys, ${tp.sells24h ?? "n/a"} sells`, tp.buys24h !== null && tp.sells24h !== null ? `${tp.buys24h}/${tp.sells24h}` : null, ep(`tokens/${mint}?include=top_pools`), "flow");
        if (tp.createdAt) add("Top pool created", tp.createdAt.slice(0, 10), tp.createdAt, ep(`tokens/${mint}?include=top_pools`), "market");
      }
      add("Pool count (top)", String(market.pools.length), market.pools.length, ep(`tokens/${mint}?include=top_pools`), "market");
    }
    if (info) {
      if (info.mintAuthority) add("Mint authority", info.mintAuthority === "yes" ? "active" : "revoked", info.mintAuthority === "yes" ? 1 : 0, ep(`tokens/${mint}/info`), "safety");
      if (info.freezeAuthority) add("Freeze authority", info.freezeAuthority === "yes" ? "active" : "revoked", info.freezeAuthority === "yes" ? 1 : 0, ep(`tokens/${mint}/info`), "safety");
      if (info.gtScore !== null) add("GT Score (CoinGecko)", info.gtScore.toFixed(1) + " / 100", info.gtScore, ep(`tokens/${mint}/info`), "safety");
      if (info.holdersCount !== null) add("Holders", Intl.NumberFormat("en-US").format(info.holdersCount), info.holdersCount, ep(`tokens/${mint}/info`), "holders");
      if (info.top10Pct !== null) add("Top 10 holders share", `${info.top10Pct.toFixed(1)}%`, info.top10Pct, ep(`tokens/${mint}/info`), "holders");
      if (info.devHoldingPct !== null) add("Dev holding", `${info.devHoldingPct.toFixed(1)}%`, info.devHoldingPct, ep(`tokens/${mint}/info`), "holders");
      if (info.isHoneypot === "yes") add("Honeypot flag", info.isHoneypot, info.isHoneypot, ep(`tokens/${mint}/info`), "safety");
    }
    if (holders && holders.length) {
      const top = holders[0];
      add("Largest holder", `${top.pct?.toFixed(1) ?? "n/a"}%${top.label ? ` (${top.label})` : ""}`, top.pct, ep(`tokens/${mint}/top_holders`), "holders");
    }
    if (trades && trades.length) {
      const buys = trades.filter((t) => t.kind === "buy").reduce((s, t) => s + (t.volumeUsd || 0), 0);
      const sells = trades.filter((t) => t.kind === "sell").reduce((s, t) => s + (t.volumeUsd || 0), 0);
      add(`Last ${trades.length} trades buy volume`, fmtUsd(buys), buys, ep(`tokens/${mint}/trades`), "flow");
      add(`Last ${trades.length} trades sell volume`, fmtUsd(sells), sells, ep(`tokens/${mint}/trades`), "flow");
    }
    let candles: number[][] = [];
    const topPool = market?.pools[0]?.address || null;
    if (topPool) {
      candles = (await cgGet0(() => poolOhlcv(topPool, "hour", 1, 168), "price candles", gaps)) || [];
      if (candles.length > 24) {
        const last = candles[candles.length - 1][4];
        const d1 = candles[Math.max(0, candles.length - 25)][4];
        const d7 = candles[0][4];
        const hi = Math.max(...candles.map((c) => c[2]));
        const lo = Math.min(...candles.map((c) => c[3]));
        add("7d change", fmtPct(((last - d7) / d7) * 100), ((last - d7) / d7) * 100, ep(`pools/${topPool}/ohlcv/hour`), "chart");
        add("24h change (candles)", fmtPct(((last - d1) / d1) * 100), ((last - d1) / d1) * 100, ep(`pools/${topPool}/ohlcv/hour`), "chart");
        add("7d high", fmtUsd(hi), hi, ep(`pools/${topPool}/ohlcv/hour`), "chart");
        add("7d low", fmtUsd(lo), lo, ep(`pools/${topPool}/ohlcv/hour`), "chart");
      }
    }
    ev.candles = candles;
    ev.topPool = topPool;
    ev.symbol = info?.symbol || market?.symbol || "?";
    ev.name = info?.name || market?.name || "Unknown token";
    ev.image = info?.image || market?.image || null;
  });
  return { ...ev, facts, calls, gaps, score: score(facts) } as Evidence;
}

export const gather = gatherEvidence;

async function cgGet0<T>(fn: () => Promise<T>, label: string, gaps: string[]): Promise<T | null> {
  try { return await fn(); } catch (e: any) { gaps.push(`${label}: ${String(e?.message || e).slice(0, 140)}`); return null; }
}

/** Gecko Analyst's own risk score. 0 is safest, 100 is riskiest. Not a CoinGecko metric. */
export function score(facts: Fact[]) {
  const get = (label: string) => facts.find((f) => f.label === label);
  const num = (label: string) => { const v = get(label)?.raw; return typeof v === "number" ? v : null; };
  let s = 20;
  const reasons: string[] = [];
  const liq = num("Total liquidity");
  if (liq !== null) {
    if (liq < 25_000) { s += 25; reasons.push(`Liquidity is thin at ${fmtUsd(liq)}.`); }
    else if (liq < 250_000) { s += 10; reasons.push(`Liquidity is modest at ${fmtUsd(liq)}.`); }
  } else s += 10;
  if (num("Mint authority") === 1) { s += 15; reasons.push("Mint authority is still active, so supply can grow."); }
  if (num("Freeze authority") === 1) { s += 10; reasons.push("Freeze authority is still active."); }
  const top10 = num("Top 10 holders share");
  if (top10 !== null && top10 > 50) { s += 15; reasons.push(`Top 10 holders own ${top10.toFixed(0)}%.`); }
  const gt = num("GT Score (CoinGecko)");
  if (gt !== null && gt < 50) { s += 10; reasons.push(`GT Score is low at ${gt.toFixed(0)}.`); }
  if (gt === null) s += 5;
  const ch = num("24h change (candles)") ?? num("Top pool 24h change");
  if (ch !== null && Math.abs(ch) > 30) { s += 8; reasons.push(`Price moved ${fmtPct(ch)} in 24h.`); }
  if (get("Honeypot flag")) { s += 30; reasons.push("CoinGecko flags a honeypot risk."); }
  s = Math.max(0, Math.min(100, Math.round(s)));
  if (!reasons.length) reasons.push("No major red flags in the data we could read.");
  return { value: s, band: (s >= 60 ? "high" : s >= 35 ? "medium" : "low") as "low" | "medium" | "high", reasons };
}
