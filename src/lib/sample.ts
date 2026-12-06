// Public sample memo (Bonk) built from real CoinGecko data and cached, so anyone can read a full memo without a wallet.
// Cache: memory for 6 hours, and the persistent store when it is configured, so cold starts do not rebuild it.
// If a refresh fails the last good memo is kept. New research always needs a wallet sign in.
import "server-only";
import { gatherEvidence } from "@/lib/facts";
import { writeMemo, type Memo } from "@/lib/memo";
import { kvConfigured, kvGet, kvSet } from "@/lib/kv";

export const SAMPLE_MINT = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263"; // Bonk
const TTL = 6 * 3600_000;
const KEY = "ga:sample:bonk:v1";

export type Sample = {
  at: number;
  mint: string;
  symbol: string;
  name: string;
  image: string | null;
  memo: Memo;
  facts: { id: string; label: string; value: string; endpoint: string }[];
  gaps: string[];
  score: { value: number; band: string; reasons: string[] };
  candles: number[][];
  calls: number;
};

let mem: Sample | null = null;
let inflight: Promise<Sample> | null = null;

async function build(): Promise<Sample> {
  const ev = await gatherEvidence(SAMPLE_MINT);
  if (!ev.facts.length) throw new Error(ev.gaps[0] || "CoinGecko returned no data for the sample token.");
  const memo = await writeMemo(ev);
  return {
    at: Date.now(), mint: SAMPLE_MINT, symbol: ev.symbol, name: ev.name, image: ev.image, memo,
    facts: ev.facts.map(({ id, label, value, endpoint }) => ({ id, label, value, endpoint })),
    gaps: ev.gaps, score: ev.score, candles: ev.candles, calls: ev.calls.length,
  };
}

export async function getSample(): Promise<Sample> {
  if (mem && Date.now() - mem.at < TTL) return mem;
  if (!mem && kvConfigured()) {
    const shared = await kvGet<Sample>(KEY).catch(() => null);
    if (shared && Date.now() - shared.at < TTL) { mem = shared; return shared; }
  }
  inflight ??= build().finally(() => { inflight = null; });
  try {
    const s = await inflight;
    mem = s;
    if (kvConfigured()) await kvSet(KEY, s, TTL / 1000 * 2).catch(() => {});
    return s;
  } catch (e) {
    if (mem) return mem; // stale is better than an error page
    throw e;
  }
}
