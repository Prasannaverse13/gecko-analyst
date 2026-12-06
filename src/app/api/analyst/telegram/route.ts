import { requireSession } from "@/lib/session";
import { NO_TELEGRAM_MESSAGE, getTelegramStatus, removeTelegram, saveTelegram, sendTelegram, validateTelegram } from "@/lib/telegram";

export const dynamic = "force-dynamic";

// GET: is Telegram set up for this wallet. Returns the last 4 token characters only, never the token.
export async function GET() {
  const s = await requireSession();
  if (s instanceof Response) return s;
  return Response.json(await getTelegramStatus(s.address));
}

// PUT: save this wallet's own bot token and chat id.
export async function PUT(req: Request) {
  const s = await requireSession();
  if (s instanceof Response) return s;
  const b = (await req.json().catch(() => null)) ?? {};
  const v = validateTelegram(b.token, b.chatId);
  if ("error" in v) return Response.json({ error: v.error }, { status: 400 });
  await saveTelegram(s.address, v.token, v.chatId);
  return Response.json(await getTelegramStatus(s.address));
}

// DELETE: remove the saved values.
export async function DELETE() {
  const s = await requireSession();
  if (s instanceof Response) return s;
  await removeTelegram(s.address);
  return Response.json({ configured: false });
}

// POST: send a message with this wallet's own bot.
export async function POST(req: Request) {
  const s = await requireSession();
  if (s instanceof Response) return s;
  if (!(await getTelegramStatus(s.address)).configured) return Response.json({ error: NO_TELEGRAM_MESSAGE }, { status: 400 });
  const b = (await req.json().catch(() => null)) ?? {};
  const text = String(b.text || "").slice(0, 3500);
  if (!text) return Response.json({ error: "Nothing to send." }, { status: 400 });
  try {
    await sendTelegram(s.address, text + "\n\nData: CoinGecko API");
    return Response.json({ ok: true });
  } catch (e: any) {
    return Response.json({ error: String(e?.message || e) }, { status: 400 });
  }
}
