// Saved memos per signed in wallet, kept on the server in the persistent store (src/lib/kv.ts).
import "server-only";
import { kvGet, kvSet } from "@/lib/kv";
import type { SavedMemo } from "@/lib/store";

const key = (address: string) => `ga:memos:${address}`;
const MAX = 100;

export async function listMemos(address: string): Promise<SavedMemo[]> {
  const v = await kvGet<SavedMemo[]>(key(address));
  return Array.isArray(v) ? v : [];
}

const str = (v: unknown, max: number) => (typeof v === "string" && v.length <= max ? v : null);

/** Keeps only well formed memos, so a client cannot store arbitrary data. Returns null if the input is not a list. */
export function cleanMemos(input: unknown): SavedMemo[] | null {
  if (!Array.isArray(input)) return null;
  const out: SavedMemo[] = [];
  for (const m of input.slice(0, MAX)) {
    if (!m || typeof m !== "object") continue;
    const id = str(m.id, 40), mint = str(m.mint, 64), symbol = str(m.symbol, 40), name = str(m.name, 120), text = str(m.text, 20000), hash = str(m.hash, 64), band = str(m.band, 16);
    if (!id || !mint || !symbol || !name || text === null || !hash || !band || !/^[0-9a-f]{64}$/.test(hash)) continue;
    const facts = Array.isArray(m.facts)
      ? m.facts.slice(0, 60).map((f: any) => ({ id: str(f?.id, 12) || "", label: str(f?.label, 200) || "", value: str(f?.value, 400) || "", endpoint: str(f?.endpoint, 400) || "" })).filter((f: any) => f.id)
      : [];
    out.push({
      id, at: Number(m.at) || Date.now(), mint, symbol, name, image: str(m.image, 500), text, mode: m.mode === "ai" ? "ai" : "rules", facts,
      score: Math.max(0, Math.min(100, Number(m.score) || 0)), band, hash, ...(str(m.anchor, 120) ? { anchor: m.anchor } : {}),
    });
  }
  return out;
}

export async function replaceMemos(address: string, list: SavedMemo[]) {
  await kvSet(key(address), list.slice(0, MAX));
}
