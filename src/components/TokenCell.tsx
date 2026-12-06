/* eslint-disable @next/next/no-img-element */
export function TokenCell({ image, symbol, name }: { image?: string | null; symbol: string; name?: string }) {
  return (
    <div className="row" style={{ gap: 10, minWidth: 0 }}>
      {image ? <img className="tk" src={image} alt="" /> : <span className="tk tk-ph">{(symbol || "?").slice(0, 3).toUpperCase()}</span>}
      <div style={{ minWidth: 0 }}>
        <div style={{ fontFamily: "var(--serif)", fontSize: 20, lineHeight: 1.1 }}>{symbol}</div>
        {name && <div className="small" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{name}</div>}
      </div>
    </div>
  );
}
