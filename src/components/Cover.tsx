"use client";
import { Reveal } from "./ui";
import { TypeField, sampleRows } from "./TypeField";
import { APP } from "@/app.config";

/** Cover page: a movable type field over sample data, a centered serif promise, then the sign in. */
export function Cover({ children }: { children: React.ReactNode }) {
  const rows = sampleRows();
  return (
    <>
      <div className="cover">
        <Reveal style={{ width: "100%" }}>
          <div className="idx" style={{ display: "flex", justifyContent: "space-between", marginBottom: 10 }}>
            <span>Plate 01 · sample hourly volume and moves</span>
            <span>Sample data</span>
          </div>
          <TypeField rows={rows} height={132} label="Sample movable type field: rows of vertical rules mapped to hourly volume and price moves" />
        </Reveal>
        <Reveal delay={0.12}>
          <h1 className="display">
            {APP.headline[0]}
            <br />
            <em>{APP.headline[1]}</em>
          </h1>
        </Reveal>
        <Reveal delay={0.2}><p className="lead" style={{ textAlign: "center", margin: "0 auto" }}>{APP.tagline}</p></Reveal>
        <Reveal delay={0.28} style={{ width: "100%", display: "flex", justifyContent: "center" }}>{children}</Reveal>
      </div>
      <Reveal delay={0.36}>
        <div className="features">
          {APP.features.map((f, i) => (
            <div key={f.title}>
              <span className="idx">0{i + 1}</span>
              <h2 className="h-card">{f.title}</h2>
              <p className="small" style={{ margin: 0 }}>{f.text}</p>
            </div>
          ))}
        </div>
      </Reveal>
    </>
  );
}
