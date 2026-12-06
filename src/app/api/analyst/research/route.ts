import { requireSession } from "@/lib/session";
import { ndjson } from "@/lib/stream";
import { gather } from "@/lib/facts";
import { writeMemo } from "@/lib/memo";
import { isMint } from "@/lib/format";
import { aiEnabled } from "@/lib/ai";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: Request) {
  const s = await requireSession();
  if (s instanceof Response) return s;
  const body = (await req.json().catch(() => null)) ?? {};
  const mint = String(body.mint || "").trim();
  if (!isMint(mint)) return Response.json({ error: "Send a valid Solana mint address." }, { status: 400 });
  return ndjson(async (emit) => {
    emit({ type: "status", text: "Collecting evidence from CoinGecko" });
    const ev = await gather(mint, emit);
    ev.mint = mint;
    if (!ev.facts.length) {
      emit({ type: "error", error: ev.gaps[0] || "CoinGecko returned no data for this token." });
      return;
    }
    emit({ type: "status", text: aiEnabled() ? "Writing the memo" : "Writing the memo (rule based, no AI key set)" });
    const memo = await writeMemo(ev);
    emit({ type: "memo", memo });
    emit({ type: "done", evidence: { mint, symbol: ev.symbol, name: ev.name, image: ev.image, facts: ev.facts, gaps: ev.gaps, score: ev.score, candles: ev.candles, topPool: ev.topPool, calls: ev.calls.length }, createdAt: Date.now() });
  });
}
