import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { kvDel, kvGet, kvSet } from "@/lib/kv";

// Per user Telegram settings. Each signed in wallet saves its own bot token and chat id.
// Stored in the persistent KV store (src/lib/kv.ts). The bot token is encrypted (AES-256-GCM, key derived from SESSION_SECRET)
// before it is stored, so the database never holds it in plain text. Rotating SESSION_SECRET makes saved tokens unreadable
// and users must enter them again. The token is never sent back to the browser and never logged. Only the last 4 characters are shown.

type Entry = { enc: string; last4: string; chatId: string; savedAt: number };

const key = (address: string) => `ga:tg:${address}`;
const TOKEN_RE = /^\d{5,}:[A-Za-z0-9_-]{30,}$/;
const CHAT_RE = /^(-?\d{1,20}|@[A-Za-z][A-Za-z0-9_]{3,})$/;

export const NO_TELEGRAM_MESSAGE =
  "Telegram is not set up for your wallet. Open Memos and fill in the Telegram settings box with your own bot token and chat id.";

function aesKey() {
  const secret = process.env.SESSION_SECRET?.trim();
  if (!secret) {
    if (process.env.NODE_ENV === "production") throw new Error("SESSION_SECRET is not set on the server, so Telegram settings cannot be stored safely.");
    return createHash("sha256").update("dev-only-secret-change-me-dev-only-secret-change-me").digest();
  }
  return createHash("sha256").update(secret).digest();
}
function encrypt(plain: string) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", aesKey(), iv);
  const ct = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), ct].map((b) => b.toString("base64")).join(".");
}
function decrypt(enc: string): string | null {
  try {
    const [iv, tag, ct] = enc.split(".").map((x) => Buffer.from(x, "base64"));
    const d = createDecipheriv("aes-256-gcm", aesKey(), iv);
    d.setAuthTag(tag);
    return Buffer.concat([d.update(ct), d.final()]).toString("utf8");
  } catch {
    return null;
  }
}

export type TelegramStatus = { configured: boolean; tokenLast4?: string; chatId?: string };

export async function getTelegramStatus(address: string): Promise<TelegramStatus> {
  const e = await kvGet<Entry>(key(address));
  if (!e) return { configured: false };
  return { configured: true, tokenLast4: e.last4, chatId: e.chatId };
}

export function validateTelegram(tokenIn: unknown, chatIn: unknown): { token: string; chatId: string } | { error: string } {
  const token = String(tokenIn ?? "").trim();
  const chatId = String(chatIn ?? "").trim();
  if (!TOKEN_RE.test(token)) return { error: "That does not look like a bot token. It looks like 123456789:ABC... and comes from BotFather." };
  if (!CHAT_RE.test(chatId)) return { error: "Chat id must be a number such as 123456789 (groups are negative) or a channel name like @mychannel." };
  return { token, chatId };
}

export async function saveTelegram(address: string, token: string, chatId: string) {
  await kvSet(key(address), { enc: encrypt(token), last4: token.slice(-4), chatId, savedAt: Date.now() } satisfies Entry);
}

export async function removeTelegram(address: string) {
  await kvDel(key(address));
}

/** Send with the signed in user's own bot. Throws a message that never contains the token. */
export async function sendTelegram(address: string, text: string) {
  const saved = await kvGet<Entry>(key(address));
  if (!saved) throw new Error(NO_TELEGRAM_MESSAGE);
  const token = decrypt(saved.enc);
  if (!token) throw new Error("Your saved Telegram settings could not be read. Save your bot token and chat id again in the Telegram settings box on Memos.");
  const e = { token, chatId: saved.chatId };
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
