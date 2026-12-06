import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { SignIn } from "@/components/SignIn";
import { Brand, Footer } from "@/components/AppShell";
import { Cover } from "@/components/Cover";
import { APP } from "@/app.config";

export const dynamic = "force-dynamic";

// The only public page: sign in with MetaMask. Signed in users go straight to the dashboard.
export default async function Home() {
  const s = await getSession();
  if (s) redirect("/dashboard");
  return (
    <>
      <header className="strip">
        <Brand />
        <div className="strip-r"><span className="idx" style={{ color: "rgba(237,233,229,0.7)", padding: "0 12px" }}>{APP.track}</span></div>
      </header>
      <div className="page" style={{ paddingTop: 96 }}>
        <main>
          <Cover>
            <SignIn />
          </Cover>
        </main>
        <Footer />
      </div>
    </>
  );
}
