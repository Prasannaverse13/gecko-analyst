import "server-only";
import { gather } from "@/lib/facts";
import { runAgent, aiEnabled, type ToolDef } from "@/lib/ai";
import { searchTokens } from "@/lib/cg";
import { isMint } from "@/lib/format";

const TOOLS: ToolDef[] = [
  { name: "search_token", description: "Find a Solana token mint by name or symbol.", parameters: { type: "object", properties: { query: { type: "string" } }, required: ["query"] } },
  { name: "get_evidence", description: "Get numbered CoinGecko facts (price, liquidity, volume, holders, safety, trades, candle stats) for a Solana mint. Returns facts with ids like F3.", parameters: { type: "object", properties: { mint: { type: "string" } }, required: ["mint"] } },
  { name: "get_hourly_moves", description: "Get the 6 largest hourly candle moves in the last 7 days for a mint, with volume.", parameters: { type: "object", properties: { mint: { type: "string" } }, required: ["mint"] } },
];

const SYSTEM = `You are Gecko Analyst. Answer questions about Solana tokens using tools only.
Rules: use only tool results. Cite fact ids like [F3] after every number. For hourly moves cite them as [M1], [M2] in the order returned. If data is missing, say so. No advice. Under 200 words.
For "why did it move" questions: get evidence and hourly moves, then name the most likely drivers that the data supports (volume spike, buy or sell pressure, thin liquidity, a new pool) and say clearly that CoinGecko data cannot see news, so news is not covered.`;

export async function ask(question: string, mint?: string, emit: (e: Record<string, unknown>) => void = () => {}) {
  const allFacts: Record<string, any> = {};
  const moves: any[] = [];
  const evidence = new Map<string, ReturnType<typeof gather>>();
  let factCount = 0;
  // One gather per mint, with fact ids that stay unique across tokens.
  const evidenceFor = (m: string) => {
    let p = evidence.get(m);
    if (!p) {
      p = gather(m).then((ev) => {
        for (const f of ev.facts) { f.id = `F${++factCount}`; allFacts[f.id] = f; }
        return ev;
      });
      evidence.set(m, p);
    }
    return p;
  };
  const execute = async (name: string, args: any) => {
    emit({ type: "tool", name, args });
    if (name === "search_token") return { results: await searchTokens(String(args.query || "")) };
    const m = String(args.mint || "");
    if (!isMint(m)) throw new Error("Invalid mint");
    const ev = await evidenceFor(m);
    if (name === "get_evidence") return { symbol: ev.symbol, facts: ev.facts.map((f) => ({ id: f.id, label: f.label, value: f.value })), gaps: ev.gaps };
    const c = ev.candles;
    const rows = c
      .map((k, i) => (i ? { at: new Date(k[0] * 1000).toISOString().slice(0, 13) + "h", changePct: ((k[4] - c[i - 1][4]) / c[i - 1][4]) * 100, volumeUsd: k[5] } : null))
      .filter(Boolean) as { at: string; changePct: number; volumeUsd: number }[];
    const top = rows.sort((a, b) => Math.abs(b.changePct) - Math.abs(a.changePct)).slice(0, 6);
    const avgVol = c.length ? c.reduce((s, k) => s + k[5], 0) / c.length : 0;
    const out = top.map((r, i) => ({ id: `M${moves.length + i + 1}`, ...r, changePct: Number(r.changePct.toFixed(2)), volumeUsd: Math.round(r.volumeUsd), volumeVsAvg: avgVol ? Number((r.volumeUsd / avgVol).toFixed(1)) : null }));
    moves.push(...out);
    return { moves: out, avgHourlyVolumeUsd: Math.round(avgVol) };
  };

  if (!aiEnabled()) {
    // No AI key: still answer with evidence for a given mint.
    if (!mint || !isMint(mint)) return { mode: "rules" as const, text: "Add AI_API_KEY to ask free form questions. Pick a token on the Research page for a rule based memo.", facts: {}, moves: [], trace: [] };
    const out = await execute("get_hourly_moves", { mint });
    await execute("get_evidence", { mint });
    const m = (out as any).moves as any[];
    const lines = m.slice(0, 3).map((x) => `Hour ${x.at} moved ${x.changePct > 0 ? "+" : ""}${x.changePct}% on volume ${x.volumeVsAvg}x the hourly average [${x.id}].`);
    return { mode: "rules" as const, text: `Largest hourly moves in the last 7 days:\n${lines.join("\n")}\nCoinGecko data cannot see news. Add AI_API_KEY for a written explanation.`, facts: allFacts, moves, trace: [] };
  }
  const r = await runAgent({ system: SYSTEM, user: mint ? `Token mint: ${mint}\nQuestion: ${question}` : question, tools: TOOLS, execute, maxSteps: 7 });
  return { mode: "ai" as const, text: r.text, facts: allFacts, moves, trace: r.trace };
}
