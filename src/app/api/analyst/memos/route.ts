import { requireSession } from "@/lib/session";
import { cleanMemos, listMemos, replaceMemos } from "@/lib/memos-store";

export const dynamic = "force-dynamic";

// Saved memos of the signed in wallet, stored on the server (persistent KV), not in the browser.
export async function GET() {
  const s = await requireSession();
  if (s instanceof Response) return s;
  try {
    return Response.json({ memos: await listMemos(s.address) });
  } catch (e: any) {
    return Response.json({ error: String(e?.message || e) }, { status: 503 });
  }
}

// PUT replaces the list (the client adds, removes and marks anchored, then sends the whole list).
export async function PUT(req: Request) {
  const s = await requireSession();
  if (s instanceof Response) return s;
  const raw = await req.text();
  if (raw.length > 2_000_000) return Response.json({ error: "Too much data." }, { status: 413 });
  let body: any = null;
  try { body = JSON.parse(raw); } catch {}
  const list = cleanMemos(body?.memos);
  if (!list) return Response.json({ error: "Send { memos: [...] }." }, { status: 400 });
  try {
    await replaceMemos(s.address, list);
    return Response.json({ memos: list });
  } catch (e: any) {
    return Response.json({ error: String(e?.message || e) }, { status: 503 });
  }
}
