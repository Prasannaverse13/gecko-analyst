import "server-only";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";

// Per user Telegram settings. Each signed in wallet saves its own bot token and chat id.
// Stored in a server side JSON file (.data/telegram.json, git ignored, written with mode 600).
// The token is never sent back to the browser and never logged. Only the last 4 characters are shown.

type Entry = { token: string; chatId: string; savedAt: number };
type Db = Record<string, Entry>;

const FILE = path.join(process.cwd(), ".data", "telegram.json");
const TOKEN_RE = /^\d{5,}:[A-Za-z0-9_-]{30,}$/;
const CHAT_RE = /^(-?\d{1,20}|@[A-Za-z][A-Za-z0-9_]{3,})$/;

export const NO_TELEGRAM_MESSAGE =
  "Telegram is not set up for your wallet. Open Memos and fill in the Telegram settings box with your own bot token and chat id.";

async function read(): Promise<Db> {
  try {
    const d = JSON.parse(await readFile(FILE, "utf8"));
    return d && typeof d === "object" ? (d as Db) : {};
  } catch {
    return {};
  }
}

// Serialise writes so two requests cannot overwrite each other.
let queue: Promise<unknown> = Promise.resolve();
function mutate(fn: (db: Db) => void): Promise<void> {
  const run = queue.then(async () => {
    const db = await read();
    fn(db);
    await mkdir(path.dirname(FILE), { recursive: true });
    const tmp = FILE + ".tmp";
    await writeFile(tmp, JSON.stringify(db), { mode: 0o600 });
    await rename(tmp, FILE);
  });
  queue = run.catch(() => {});
  return run;
}

export type TelegramStatus = { configured: boolean; tokenLast4?: string; chatId?: string };

export async function getTelegramStatus(address: string): Promise<TelegramStatus> {
  const e = (await read())[address];
  if (!e) return { configured: false };
  return { configured: true, tokenLast4: e.token.slice(-4), chatId: e.chatId };
}

export function validateTelegram(tokenIn: unknown, chatIn: unknown): { token: string; chatId: string } | { error: string } {
  const token = String(tokenIn ?? "").trim();
  const chatId = String(chatIn ?? "").trim();
  if (!TOKEN_RE.test(token)) return { error: "That does not look like a bot token. It looks like 123456789:ABC... and comes from BotFather." };
  if (!CHAT_RE.test(chatId)) return { error: "Chat id must be a number such as 123456789 (groups are negative) or a channel name like @mychannel." };
  return { token, chatId };
}

export async function saveTelegram(address: string, token: string, chatId: string) {
  await mutate((db) => { db[address] = { token, chatId, savedAt: Date.now() }; });
}

export async function removeTelegram(address: string) {
  await mutate((db) => { delete db[address]; });
}

/** Send with the signed in user's own bot. Throws a message that never contains the token. */
export async function sendTelegram(address: string, text: string) {
  const e = (await read())[address];
  if (!e) throw new Error(NO_TELEGRAM_MESSAGE);
  let res: Response;
  try {
    res = await fetch(`https://api.telegram.org/bot${e.token}/sendMessage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ chat_id: e.chatId, text: text.slice(0, 4000), disable_web_page_preview: true }),
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    throw new Error("Could not reach Telegram. Try again in a moment.");
  }
  const b: any = await res.json().catch(() => ({}));
  if (!res.ok || !b.ok) {
    const d = String(b.description || res.status).replaceAll(e.token, "[token]");
    throw new Error(`Telegram refused the message: ${d}. Check your bot token and chat id in the Telegram settings box on Memos.`);
  }
  return true;
}
