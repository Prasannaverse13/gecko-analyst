"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { LogOut } from "lucide-react";
import { useWallet } from "./WalletProvider";
import { MetaMaskFox } from "./SignIn";
import { APP } from "@/app.config";
import { shortAddr } from "@/lib/format";

type Toast = { id: number; text: string; err?: boolean };
const ToastCtx = createContext<(text: string, err?: boolean) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

const SessionCtx = createContext<string>("");
/** The signed in wallet address (from the server session). */
export const useAddress = () => useContext(SessionCtx);

export function Brand({ compact }: { compact?: boolean }) {
  return (
    <Link href="/" className="brand">
      <span className="brand-mark">{APP.mark}</span>
      {!compact && <span className="brand-name">{APP.name}</span>}
    </Link>
  );
}

export function Footer() {
  return (
    <footer className="footer">
      <span>{APP.name} · {APP.track} · Long Tail hackathon</span>
      <span>Data from <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer">CoinGecko API</a></span>
    </footer>
  );
}

export function AppShell({ address, children }: { address: string; children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const w = useWallet();
  const rm = useReducedMotion();
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [leaving, setLeaving] = useState(false);

  const toast = useCallback((text: string, err?: boolean) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, text, err }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4500);
  }, []);

  // No automatic wallet popup here. Pages call w.connect(true) only when a signature is needed.

  async function disconnect() {
    setLeaving(true);
    await w.disconnect();
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/");
    router.refresh();
  }

  const mismatch = w.address && w.address !== address;

  return (
    <SessionCtx.Provider value={address}>
      <ToastCtx.Provider value={toast}>
        <header className="strip">
          <Brand compact />
          <nav aria-label="Main">
            {APP.nav.map((n) => (
              <Link key={n.href} href={n.href} className={pathname === n.href ? "active" : ""} aria-current={pathname === n.href ? "page" : undefined}>
                {n.label}
              </Link>
            ))}
          </nav>
          <div className="strip-r">
            <span className="chip" title={address}>
              <MetaMaskFox size={16} />
              {shortAddr(address)}
              <span className={`tick ${w.address ? "on" : ""}`} title={w.address ? "MetaMask connected" : "MetaMask not connected in this tab"} />
            </span>
            <button className="btn-disc" onClick={disconnect} disabled={leaving}>
              <LogOut className="icn" aria-hidden />
              {leaving ? "Leaving…" : "Disconnect wallet"}
            </button>
          </div>
        </header>
        <div className="page">
          {mismatch && (
            <div className="notice notice-warn" style={{ marginBottom: 16 }}>
              MetaMask switched to {shortAddr(w.address!)}. You are signed in as {shortAddr(address)}. Disconnect and sign in again to use the new account.
            </div>
          )}
          <main>{children}</main>
          <Footer />
        </div>
        <div className="toast-wrap" role="status" aria-live="polite">
          <AnimatePresence>
            {toasts.map((t) => (
              <motion.div key={t.id} className={`toast ${t.err ? "err" : ""}`} initial={rm ? { opacity: 0 } : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.5, ease: [0.2, 0.7, 0.1, 1] }}>
                {t.text}
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </ToastCtx.Provider>
    </SessionCtx.Provider>
  );
}
