"use client";
export type SavedMemo = {
  id: string;
  at: number;
  mint: string;
  symbol: string;
  name: string;
  image: string | null;
  text: string;
  mode: "ai" | "rules";
  facts: { id: string; label: string; value: string; endpoint: string }[];
  score: number;
  band: string;
  hash: string;
  anchor?: string;
};
const key = (a: string) => `ga:memos:${a}`;
export function loadMemos(address: string): SavedMemo[] {
  try { return JSON.parse(localStorage.getItem(key(address)) || "[]"); } catch { return []; }
}
export function saveMemos(address: string, list: SavedMemo[]) {
  try { localStorage.setItem(key(address), JSON.stringify(list.slice(0, 100))); } catch {}
}
