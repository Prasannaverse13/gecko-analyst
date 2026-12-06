// Persistent key value store for saved memos, Telegram settings and the cached sample memo.
//
// Production: Upstash Redis over its REST API. Vercel KV / Upstash from the Vercel Marketplace sets
// KV_REST_API_URL and KV_REST_API_TOKEN (or UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN). No extra package needed.
// Local dev without those variables: a JSON file in .data/ (git ignored). That file does not exist on Vercel,
// so in production a missing configuration is an explicit error, never a silent loss of data.
import "server-only";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";

const url = () => (process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || "").replace(/\/$/, "");
const tok = () => process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || "";

export const kvConfigured = () => !!(url() && tok());
export const KV_NOT_CONFIGURED = "Storage is not configured on this server. Set KV_REST_API_URL and KV_REST_API_TOKEN (Vercel KV or Upstash Redis).";

async function cmd(args: (string | number)[]): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch(url(), { method: "POST", headers: { authorization: `Bearer ${tok()}`, "content-type": "application/json" }, body: JSON.stringify(args), cache: "no-store", signal: AbortSignal.timeout(10000) });
  } catch {
    throw new Error("Could not reach the storage service. Try again in a moment.");
  }
  const b: any = await res.json().catch(() => ({}));
  if (!res.ok || b.error) throw new Error("The storage service refused the request.");
  return b.result;
}

// ---- local dev fallback ----
const FILE = path.join(process.cwd(), ".data", "kv.json");
async function readFileDb(): Promise<Record<string, string>> {
  try { const d = JSON.parse(await readFile(FILE, "utf8")); return d && typeof d === "object" ? d : {}; } catch { return {}; }
}
let queue: Promise<unknown> = Promise.resolve();
function mutateFile(fn: (db: Record<string, string>) => void): Promise<void> {
  const run = queue.then(async () => {
    const db = await readFileDb();
    fn(db);
    await mkdir(path.dirname(FILE), { recursive: true });
    await writeFile(FILE + ".tmp", JSON.stringify(db), { mode: 0o600 });
    await rename(FILE + ".tmp", FILE);
  });
  queue = run.catch(() => {});
  return run;
}
function mode(): "rest" | "file" {
  if (kvConfigured()) return "rest";
  if (process.env.NODE_ENV === "production") throw new Error(KV_NOT_CONFIGURED);
  return "file";
}

export async function kvGet<T = unknown>(key: string): Promise<T | null> {
  const raw = mode() === "rest" ? ((await cmd(["GET", key])) as string | null) : (await readFileDb())[key] ?? null;
  if (raw === null || raw === undefined) return null;
  try { return JSON.parse(raw) as T; } catch { return null; }
}

export async function kvSet(key: string, value: unknown, ttlSeconds?: number): Promise<void> {
  const raw = JSON.stringify(value);
  if (mode() === "rest") { await cmd(ttlSeconds ? ["SET", key, raw, "EX", ttlSeconds] : ["SET", key, raw]); return; }
  await mutateFile((db) => { db[key] = raw; });
}

export async function kvDel(key: string): Promise<void> {
  if (mode() === "rest") { await cmd(["DEL", key]); return; }
  await mutateFile((db) => { delete db[key]; });
}
