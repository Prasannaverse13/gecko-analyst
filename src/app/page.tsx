import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { SignIn } from "@/components/SignIn";
import { Brand, Footer } from "@/components/AppShell";
import { Cover } from "@/components/Cover";
import { APP } from "@/app.config";

export const dynamic = "force-dynamic";

// Landing: sign in with MetaMask, or read the public sample memo at /sample. Signed in users go straight to the dashboard.
export default async function Home() {
  const s = await getSession();
  if (s) redirect("/dashboard");
  return (
    <>
      <header className="strip">
        <Brand />
        <div className="strip-r"><Link className="idx" style={{ color: "rgba(237,233,229,0.95)", padding: "0 12px" }} href="/sample">Read a sample memo</Link><span className="idx" style={{ color: "rgba(237,233,229,0.7)", padding: "0 12px" }}>{APP.track}</span></div>
      </header>
      <div className="page" style={{ paddingTop: 96 }}>
        <main>
          <Cover>
            <SignIn />
            <p className="small" style={{ marginTop: 16 }}>No wallet? <Link href="/sample">Read a full sample memo (Bonk)</Link>. New research needs a sign in.</p>
          </Cover>
        </main>
        <Footer />
      </div>
    </>
  );
}
