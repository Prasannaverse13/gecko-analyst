import { requireSession } from "@/lib/session";
import { buildMemoTx } from "@/lib/rpc";

export const dynamic = "force-dynamic";

// Builds an unsigned Memo transaction. The wallet signs and sends it.
// The memo holds only a hash: "GeckoAnalyst1 <mint> <sha256 first 32 hex>".
export async function POST(req: Request) {
  const s = await requireSession();
  if (s instanceof Response) return s;
  const b = (await req.json().catch(() => null)) ?? {};
  const hash = String(b.hash || "");
  const mint = String(b.mint || "");
  if (!/^[0-9a-f]{64}$/.test(hash) || !/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(mint)) return Response.json({ error: "Bad hash or mint." }, { status: 400 });
  try {
    const tx = await buildMemoTx(s.address, `GeckoAnalyst1 ${mint} ${hash.slice(0, 32)}`);
    return Response.json({ tx });
  } catch (e: any) {
    return Response.json({ error: String(e?.message || e) }, { status: 502 });
  }
}
