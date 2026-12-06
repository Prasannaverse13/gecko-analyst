"use client";
import { useEffect, useMemo, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { ShieldCheck, ExternalLink, Trash2 } from "lucide-react";
import { MemoView } from "@/components/MemoView";
import { useAddress } from "@/components/AppShell";
import { TelegramSettings } from "@/components/TelegramSettings";
import { Reveal, EASE, stagger } from "@/components/ui";
import { loadMemos, saveMemos, type SavedMemo } from "@/lib/store";
import { ago } from "@/lib/format";
import { sha256Hex, solscanTx } from "@/lib/tx";

const bandColor = (b: string) => (b === "high" ? "var(--high)" : b === "medium" ? "var(--mid)" : "var(--low)");

export function Memos() {
  const address = useAddress();
  const rm = useReducedMotion();
  const [list, setList] = useState<SavedMemo[]>([]);
  const [open, setOpen] = useState<SavedMemo | null>(null);
  const [verified, setVerified] = useState<string>("");
  const [err, setErr] = useState("");
  useEffect(() => { loadMemos(address).then(setList).catch((e) => setErr(e.message)); }, [address]);
  const known = useMemo(() => new Set(open?.facts.map((f) => f.id) || []), [open]);

  async function verify(m: SavedMemo) {
    const body = `${m.mint}\n${m.text}\n${m.facts.map((f) => `${f.id}|${f.label}|${f.value}`).join("\n")}`;
    setVerified((await sha256Hex(body)) === m.hash ? "Hash matches. This memo is unchanged." : "Hash does not match. This memo was edited.");
  }
  function remove(id: string) { const n = list.filter((x) => x.id !== id); setList(n); setOpen(null); saveMemos(address, n).catch((e) => setErr(e.message)); }

  return (
    <div className="cols">
      <div className="stack" style={{ gap: 28 }}>
        <Reveal>
          <span className="idx">03 · Memos</span>
          <h1 className="display" style={{ margin: "10px 0 0" }}>Saved <em>research.</em></h1>
        </Reveal>

        {err && <div className="notice notice-error" role="alert">{err}</div>}
        {!list.length && !err && <div className="empty">No memos yet. Run research and press Save memo.</div>}
        {list.length > 0 && (
          <div className="cards">
            {list.map((m, i) => (
              <motion.button
                key={m.id}
                className={"icard" + (open?.id === m.id ? " sel" : "")}
                aria-pressed={open?.id === m.id}
                initial={rm ? { opacity: 0 } : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: rm ? 0.2 : 0.7, ease: EASE, delay: rm ? 0 : stagger(i) }}
                onClick={() => { setOpen(m); setVerified(""); }}
              >
                <div className="row between"><span className="idx">M-{m.id.slice(0, 6)}</span><span className="idx">{ago(m.at)}</span></div>
                <div className="sym">{m.symbol}</div>
                <div className="small" style={{ marginTop: -4 }}>{m.name}</div>
                <div className="row between" style={{ alignItems: "flex-end" }}>
                  <span className="sc" style={{ color: bandColor(m.band) }}>{m.score}<span style={{ fontFamily: "var(--sans)", fontSize: 13, color: "var(--soft)" }}> /100</span></span>
                  {m.anchor && <span className="idx">anchored</span>}
                </div>
              </motion.button>
            ))}
          </div>
        )}

        {open && (
          <Reveal key={open.id}>
            <article className="sheet memo-sheet">
              <div className="memo-head">
                <h2 className="h-head">{open.name} <span className="soft">{open.symbol}</span></h2>
                <div className="idx" style={{ marginTop: 4 }}>Saved {ago(open.at)} · {open.mode === "ai" ? "AI memo" : "rule based memo"} · Gecko Analyst score {open.score}/100, not a CoinGecko metric</div>
              </div>
              <MemoView text={open.text} known={known} />
              <div className="code" style={{ marginTop: 16, color: "rgba(237,233,229,0.75)", whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>sha256 {open.hash}</div>
              <div className="row-wrap" style={{ marginTop: 16 }}>
                <button className="btn" onClick={() => verify(open)}><ShieldCheck className="icn" aria-hidden />Verify hash</button>
                {open.anchor && <a className="btn btn-quiet" href={solscanTx(open.anchor)} target="_blank" rel="noreferrer"><ExternalLink className="icn" aria-hidden />View on chain</a>}
                <button className="btn btn-danger" onClick={() => remove(open.id)}><Trash2 className="icn" aria-hidden />Delete</button>
              </div>
              {verified && <div className="notice" style={{ marginTop: 12 }}>{verified}</div>}
            </article>
          </Reveal>
        )}
        <span className="attr">Memos are stored in this browser. Data from <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer">CoinGecko API</a>.</span>
      </div>
      <div className="ledger" style={{ overflow: "visible", maxHeight: "none" }}>
        <TelegramSettings />
      </div>
    </div>
  );
}
