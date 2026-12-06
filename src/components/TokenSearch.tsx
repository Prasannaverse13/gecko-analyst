"use client";

import { useEffect, useRef, useState } from "react";
import { Search } from "lucide-react";
import { api } from "@/lib/tx";
import { num } from "@/lib/format";

export type Found = { mint: string; symbol: string; name: string; image: string | null; liquidityUsd: number | null };

/** Search box: type a name, symbol or mint, pick a Solana token. */
export function TokenSearch({ onPick, placeholder = "Search a token or paste a mint", autoFocus }: { onPick: (t: Found) => void; placeholder?: string; autoFocus?: boolean }) {
  const [q, setQ] = useState("");
  const [rows, setRows] = useState<Found[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const seq = useRef(0);

  useEffect(() => {
    if (q.trim().length < 2) { setRows([]); setErr(""); return; }
    const id = ++seq.current;
    const t = setTimeout(async () => {
      setBusy(true);
      try {
        const r = await api<{ results: Found[]; error?: string }>(`/api/tokens/search?q=${encodeURIComponent(q.trim())}`);
        if (id === seq.current) { setRows(r.results || []); setErr(r.error || ""); }
      } catch (e: any) {
        if (id === seq.current) setErr(e.message);
      } finally {
        if (id === seq.current) setBusy(false);
      }
    }, 280);
    return () => clearTimeout(t);
  }, [q]);

  return (
    <div>
      <label className="search">
        <Search className="icn" aria-hidden />
        <input autoFocus={autoFocus} placeholder={placeholder} aria-label="Search a Solana token" value={q} onChange={(e) => setQ(e.target.value)} />
        {busy && <span className="spin" aria-label="Searching" />}
      </label>
      {err && <div className="notice notice-warn" style={{ marginTop: 8 }}>{err}</div>}
      {rows.length > 0 && (
        <div className="picker">
          {rows.map((t) => (
            <button key={t.mint} onClick={() => { onPick(t); setQ(""); setRows([]); }}>
              {t.image ? <img className="tk" src={t.image} alt="" width={28} height={28} /> : <span className="tk tk-ph">{t.symbol?.slice(0, 3)}</span>}
              <span style={{ flex: 1, minWidth: 0 }}>
                <b style={{ fontFamily: "var(--serif)", fontSize: 18, fontWeight: 400 }}>{t.symbol}</b> <span className="small">{t.name}</span>
              </span>
              <span className="idx">{t.liquidityUsd ? `$${num(t.liquidityUsd)} liq` : ""}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
