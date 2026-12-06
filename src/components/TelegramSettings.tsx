"use client";
import { useEffect, useState } from "react";
import { useToast } from "@/components/AppShell";
import { api } from "@/lib/tx";

type Status = { configured: boolean; tokenLast4?: string; chatId?: string };

export function TelegramSettings() {
  const toast = useToast();
  const [status, setStatus] = useState<Status | null>(null);
  const [token, setToken] = useState("");
  const [chatId, setChatId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => { api<Status>("/api/analyst/telegram").then(setStatus).catch(() => setStatus({ configured: false })); }, []);

  async function save() {
    setBusy(true); setError("");
    try {
      setStatus(await api<Status>("/api/analyst/telegram", { method: "PUT", body: JSON.stringify({ token, chatId }) }));
      setToken(""); setChatId("");
      toast("Telegram saved");
    } catch (e: any) { setError(e.message); } finally { setBusy(false); }
  }

  async function remove() {
    setBusy(true); setError("");
    try {
      setStatus(await api<Status>("/api/analyst/telegram", { method: "DELETE" }));
      toast("Telegram removed");
    } catch (e: any) { setError(e.message); } finally { setBusy(false); }
  }

  return (
    <div className="sheet pad stack" aria-label="Telegram settings">
      <div><span className="idx">Settings</span><h2 className="h-card" style={{ marginTop: 4 }}>Telegram settings</h2></div>
      {status?.configured ? (
        <div className="stack" style={{ gap: 8 }}>
          <div className="kv"><span className="k">Bot token</span><span className="v mono">saved, ends in {status.tokenLast4}</span></div>
          <div className="kv"><span className="k">Chat id</span><span className="v mono">{status.chatId}</span></div>
          <div className="small">Saved for this wallet only. The token stays on the server and is never shown again.</div>
          <div><button className="btn btn-danger" onClick={remove} disabled={busy}>Remove</button></div>
        </div>
      ) : (
        <>
          <div className="small" style={{ lineHeight: 1.7 }}>
            Send memos to your own Telegram bot.<br />
            1. In Telegram, open <b>@BotFather</b>, send <code>/newbot</code> and follow the steps. Copy the token it gives you.<br />
            2. Open a chat with your new bot and send it any message.<br />
            3. Open <b>@userinfobot</b> (or visit <code>api.telegram.org/bot&lt;token&gt;/getUpdates</code>) to read your chat id.
          </div>
          <input className="input" type="password" autoComplete="off" spellCheck={false} aria-label="Bot token" placeholder="Bot token (123456789:ABC...)" value={token} onChange={(e) => setToken(e.target.value)} />
          <input className="input" autoComplete="off" spellCheck={false} aria-label="Chat id" placeholder="Chat id (123456789)" value={chatId} onChange={(e) => setChatId(e.target.value)} />
          {error && <div className="notice notice-error">{error}</div>}
          <div><button className="btn btn-ink" onClick={save} disabled={busy || !token.trim() || !chatId.trim()}>Save</button></div>
        </>
      )}
    </div>
  );
}
