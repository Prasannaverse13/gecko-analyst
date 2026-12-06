import Link from "next/link";
import { Brand, Footer } from "@/components/AppShell";
import { SampleView } from "@/components/SampleView";
import { getSample } from "@/lib/sample";
import { APP } from "@/app.config";

export const dynamic = "force-dynamic";
export const metadata = { title: `Sample memo (Bonk) | ${APP.name}` };

// Public. One full memo from real CoinGecko data, cached. Running new research needs a wallet sign in.
export default async function Page() {
  const s = await getSample().catch((e: any) => ({ error: String(e?.message || e) }));
  return (
    <>
      <header className="strip">
        <Brand />
        <div className="strip-r"><Link className="idx" style={{ color: "rgba(237,233,229,0.85)", padding: "0 12px" }} href="/">Sign in to research</Link></div>
      </header>
      <div className="page" style={{ paddingTop: 96 }}>
        <main>
          {"error" in s ? <div className="notice notice-error" role="alert">The sample memo could not be built right now: {s.error}. Try again in a minute.</div> : <SampleView s={s} />}
        </main>
        <Footer />
      </div>
    </>
  );
}
