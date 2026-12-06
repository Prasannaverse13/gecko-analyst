// Saved memos. The source of truth is the server (persistent KV, see src/lib/kv.ts and /api/analyst/memos),
// keyed by the signed in wallet. Older memos that only exist in this browser's localStorage are uploaded once.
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

const legacyKey = (a: string) => `ga:memos:${a}`;

async function call<T>(init?: RequestInit): Promise<T> {
  const res = await fetch("/api/analyst/memos", { cache: "no-store", ...init, headers: { "content-type": "application/json", ...(init?.headers || {}) } });
  const b: any = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(b?.error || `Request failed (${res.status})`);
  return b as T;
}

export async function loadMemos(address: string): Promise<SavedMemo[]> {
  const { memos } = await call<{ memos: SavedMemo[] }>();
  try {
    const old: SavedMemo[] = JSON.parse(localStorage.getItem(legacyKey(address)) || "[]");
    if (old.length) {
      const have = new Set(memos.map((m) => m.id));
      const merged = [...memos, ...old.filter((m) => !have.has(m.id))].sort((a, b) => b.at - a.at);
      const saved = await call<{ memos: SavedMemo[] }>({ method: "PUT", body: JSON.stringify({ memos: merged }) });
      localStorage.removeItem(legacyKey(address));
      return saved.memos;
    }
  } catch {}
  return memos;
}

export async function saveMemos(_address: string, list: SavedMemo[]): Promise<SavedMemo[]> {
  return (await call<{ memos: SavedMemo[] }>({ method: "PUT", body: JSON.stringify({ memos: list.slice(0, 100) }) })).memos;
}
