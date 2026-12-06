// Movable type field: rows of vertical rules, each rule's weight mapped to real data.
// Row 1: hourly volume. Row 2: size of the hourly price move. The biggest moves are drawn in violet.
const N = 40;

export type FieldRows = { a: number[]; b: number[] };

/** Candles are CoinGecko OHLCV rows [time, open, high, low, close, volume]. */
export function rowsFromCandles(candles: number[][]): FieldRows {
  const c = [...candles].sort((x, y) => x[0] - y[0]);
  const bucket = Math.max(1, Math.floor(c.length / N));
  const a: number[] = [], b: number[] = [];
  for (let i = 0; i + bucket <= c.length && a.length < N; i += bucket) {
    const sl = c.slice(i, i + bucket);
    a.push(sl.reduce((s, k) => s + (k[5] || 0), 0));
    const o = sl[0][1], cl = sl[sl.length - 1][4];
    b.push(o ? Math.abs((cl - o) / o) : 0);
  }
  return { a, b };
}

/** Deterministic sample data for the sign in cover. */
export function sampleRows(): FieldRows {
  const a: number[] = [], b: number[] = [];
  let s = 7;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < N; i++) {
    const wave = 0.5 + 0.5 * Math.sin(i / 4.2);
    a.push(0.25 + wave * 0.5 + rnd() * 0.35);
    b.push(Math.pow(rnd(), 2.2) + (i % 13 === 6 ? 0.6 : 0));
  }
  return { a, b };
}

export function TypeField({ rows, height = 120, label }: { rows: FieldRows; height?: number; label: string }) {
  const W = 1000, gap = 8, rh = (height - gap) / 2;
  const draw = (vals: number[], y0: number, cls: string) => {
    const max = Math.max(...vals, 1e-9);
    const idx = vals.map((v, i) => [v, i]).sort((p, q) => q[0] - p[0]).slice(0, 3).map((p) => p[1]);
    const step = W / N;
    return vals.map((v, i) => {
      const w = Math.round((1 + (v / max) * 5.5) * 100) / 100;
      const hot = idx.includes(i);
      return <rect key={cls + i} className={cls} x={Math.round((i * step + (step - w) / 2) * 100) / 100} y={y0} width={w} height={rh} fill={hot ? "#9478fc" : "#1a1a1a"} style={{ animationDelay: `${i * 20}ms` }} />;
    });
  };
  return (
    <svg className="typefield" viewBox={`0 0 ${W} ${height}`} preserveAspectRatio="none" role="img" aria-label={label} style={{ height }}>
      {draw(rows.a, 0, "r1")}
      {draw(rows.b, rh + gap, "r2")}
    </svg>
  );
}
