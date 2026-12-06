import { aiEnabled, aiModel } from "@/lib/ai";
import { cgConfig } from "@/lib/cg";
import { Reveal } from "@/components/ui";

export const dynamic = "force-dynamic";

export default function Page() {
  const cg = cgConfig();
  const rows = [
    ["CoinGecko key", cg.plan !== "public" ? `set (${cg.plan})` : "missing (public API, low limits)"],
    ["AI model", aiEnabled() ? aiModel() : "no AI_API_KEY (rule based memos)"],
  ];
  const steps = [
    "The server reads CoinGecko and numbers every value as a fact (F1, F2 …).",
    "The model may only cite those ids.",
    "Any id that does not exist makes the app drop the AI memo and use the rule based one.",
    "Sentences with numbers and no tag are flagged on screen.",
    "Saving hashes the memo. Anchoring writes that hash to Solana.",
  ];
  return (
    <div className="cols">
      <div className="stack" style={{ gap: 28 }}>
        <Reveal>
          <span className="idx">04 · Agents</span>
          <h1 className="display" style={{ margin: "10px 0 0" }}>Use the analyst<br /><em>from your own agent.</em></h1>
        </Reveal>
        <Reveal delay={0.08}><p className="lead">CoinGecko publishes an MCP server and an Agent Skill. Add them to Claude, Cursor or any MCP client to give your agent the same data this app reads.</p></Reveal>
        <Reveal delay={0.14}>
          <div className="code">{`{
  "mcpServers": {
    "coingecko": {
      "url": "https://mcp.api.coingecko.com/mcp"
    }
  }
}`}</div>
          <p className="small" style={{ marginTop: 12 }}>Use the Pro endpoint with your key when you have the Analyst plan. See the CoinGecko docs for the exact URL and header.</p>
        </Reveal>
      </div>
      <Reveal delay={0.1}>
        <aside className="stack" style={{ gap: 28 }}>
          <div>
            <div className="ledger-head"><span className="idx" style={{ color: "var(--ink)" }}>Runtime status</span></div>
            {rows.map(([k, v]) => <div key={k} className="kv"><span className="k">{k}</span><span className="v mono" style={{ fontSize: 13 }}>{v}</span></div>)}
          </div>
          <div className="chapter" style={{ margin: 0 }}>
            <div className="idx" style={{ color: "rgba(237,233,229,0.6)", marginBottom: 12 }}>How the memo stays honest</div>
            <ol style={{ margin: 0, paddingLeft: 20, fontFamily: "var(--serif)", fontSize: 18, lineHeight: 1.55 }}>
              {steps.map((t, i) => <li key={i} style={{ marginBottom: 8 }}>{t}</li>)}
            </ol>
          </div>
        </aside>
      </Reveal>
    </div>
  );
}
