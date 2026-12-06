import "server-only";
import { chat, aiEnabled, aiModel } from "@/lib/ai";
import type { Evidence } from "@/lib/facts";

export type Memo = { text: string; mode: "ai" | "rules"; model: string | null; unknownCites: string[]; uncited: string[] };

const tag = (ids: string[]) => ids.map((i) => `[${i}]`).join("");

/** Rule based memo. Works with no AI key. Every line cites its facts. */
export function rulesMemo(ev: Evidence): Memo {
  const f = (label: string) => ev.facts.find((x) => x.label === label);
  const t = (label: string) => { const x = f(label); return x ? x : null; };
  const lines: string[] = [];
  const price = t("Price"), liq = t("Total liquidity"), vol = t("24h volume"), mc = t("Market cap");
  lines.push(`## Snapshot`);
  const snap = [price && `price ${price.value}${tag([price.id])}`, mc && `market cap ${mc.value}${tag([mc.id])}`, liq && `liquidity ${liq.value}${tag([liq.id])}`, vol && `24h volume ${vol.value}${tag([vol.id])}`].filter(Boolean);
  lines.push(snap.length ? `${ev.name} (${ev.symbol}) shows ${snap.join(", ")}.` : `No market data came back for ${ev.symbol}.`);
  lines.push(`## Safety`);
  const m = t("Mint authority"), fr = t("Freeze authority"), gt = t("GT Score (CoinGecko)"), t10 = t("Top 10 holders share"), dev = t("Dev holding");
  const safety: string[] = [];
  if (m) safety.push(`- Mint authority is ${m.value}${tag([m.id])}.`);
  if (fr) safety.push(`- Freeze authority is ${fr.value}${tag([fr.id])}.`);
  if (gt) safety.push(`- CoinGecko GT Score is ${gt.value}${tag([gt.id])}.`);
  if (t10) safety.push(`- Top 10 holders own ${t10.value}${tag([t10.id])}.`);
  if (dev) safety.push(`- Dev wallet holds ${dev.value}${tag([dev.id])}.`);
  lines.push(safety.length ? safety.join("\n") : "- No safety fields were returned.");
  lines.push(`## Trading flow`);
  const bs = t("Top pool buys vs sells 24h"), c24 = t("24h change (candles)"), c7 = t("7d change");
  const flow: string[] = [];
  if (c24) flow.push(`- 24h price change is ${c24.value}${tag([c24.id])}.`);
  if (c7) flow.push(`- 7d price change is ${c7.value}${tag([c7.id])}.`);
  if (bs) flow.push(`- Top pool 24h activity: ${bs.value}${tag([bs.id])}.`);
  lines.push(flow.length ? flow.join("\n") : "- No flow data was returned.");
  lines.push(`## Analyst view`);
  lines.push(`Gecko Analyst risk score is ${ev.score.value} out of 100 (${ev.score.band}). This score is our own rule based calculation. It is not a CoinGecko metric. ${ev.score.reasons.join(" ")}`);
  return { text: lines.join("\n\n"), mode: "rules", model: null, unknownCites: [], uncited: [] };
}

const SYSTEM = `You are Gecko Analyst, a careful crypto due diligence writer.
Rules:
1. Use ONLY the facts in the FACTS list. Never use outside knowledge for numbers.
2. Every sentence that states a number, date, status or comparison must end with citation tags like [F3] or [F3][F7] using fact ids from the list.
3. If a fact is missing, say it was not available. Do not guess.
4. Sections in this order, each starting with "## ": Snapshot, Safety, Trading flow, Analyst view.
5. In Analyst view, give a plain verdict (low, medium or high risk) and why. State that the risk score is the app's own calculation and not a CoinGecko metric.
6. No investment advice. No hype. Keep it under 260 words.`;

export async function writeMemo(ev: Evidence): Promise<Memo> {
  if (!aiEnabled() || ev.facts.length === 0) return rulesMemo(ev);
  try {
    const factList = ev.facts.map((f) => `${f.id} | ${f.label} | ${f.value}`).join("\n");
    const r = await chat(
      [
        { role: "system", content: SYSTEM },
        { role: "user", content: `Token: ${ev.name} (${ev.symbol}), mint ${ev.mint}\nApp risk score: ${ev.score.value}/100 (${ev.score.band}). Reasons: ${ev.score.reasons.join(" ")}\nFACTS:\n${factList}\nGaps: ${ev.gaps.join("; ") || "none"}` },
      ],
      { temperature: 0.1, maxTokens: 900 }
    );
    const text = (r.content || "").trim();
    if (!text) return rulesMemo(ev);
    const audit = auditCitations(text, ev);
    // If the model invented fact ids, fall back to the rules memo rather than ship a bad claim.
    if (audit.unknownCites.length) return rulesMemo(ev);
    return { text, mode: "ai", model: aiModel(), ...audit };
  } catch {
    return rulesMemo(ev);
  }
}

/** Find citations that point to no fact, and sentences with digits but no citation. */
export function auditCitations(text: string, ev: Evidence) {
  const ids = new Set(ev.facts.map((f) => f.id));
  const unknownCites = [...new Set([...text.matchAll(/\[(F\d+)\]/g)].map((m) => m[1]).filter((i) => !ids.has(i)))];
  const uncited: string[] = [];
  for (const raw of text.split(/\n+/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    for (const s of line.split(/(?<=[.!?])\s+/)) {
      if (/\d/.test(s) && !/\[F\d+\]/.test(s) && !/risk score|out of 100|\/ ?100/i.test(s)) uncited.push(s.slice(0, 140));
    }
  }
  return { unknownCites, uncited };
}
