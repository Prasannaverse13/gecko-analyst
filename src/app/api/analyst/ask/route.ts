import { requireSession } from "@/lib/session";
import { ask } from "@/lib/mover";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: Request) {
  const s = await requireSession();
  if (s instanceof Response) return s;
  const b = (await req.json().catch(() => null)) ?? {};
  const question = String(b.question || "").trim().slice(0, 500);
  if (!question) return Response.json({ error: "Ask a question." }, { status: 400 });
  try {
    return Response.json(await ask(question, b.mint ? String(b.mint) : undefined));
  } catch (e: any) {
    return Response.json({ error: String(e?.message || e) }, { status: 502 });
  }
}
