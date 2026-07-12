"use client";

import { useState } from "react";

export default function BarChart({
  data,
  labels,
  height = 200,
  accent = "var(--ruby)",
  tipPrefix = "",
  tipSuffix = "",
}: {
  data: number[];
  labels: string[];
  height?: number;
  accent?: string;
  tipPrefix?: string;
  tipSuffix?: string;
}) {
  const max = Math.max(...data, 1) * 1.1;
  const [hover, setHover] = useState<number | null>(null);
  const fmt = (v: number) => `${tipPrefix}${v.toLocaleString("es-ES")}${tipSuffix}`;
  return (
    <div className="ruby-barchart" style={{ height }}>
      <div className="ruby-barchart-grid">
        {[0, 0.25, 0.5, 0.75, 1].map((p) => (
          <div key={p} className="ruby-barchart-gridline" style={{ bottom: `${p * 100}%` }} />
        ))}
      </div>
      <div className="ruby-barchart-bars">
        {data.map((v, i) => (
          <div key={i} className="ruby-barchart-col" onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
            {hover === i && <div className="ruby-barchart-tip">{fmt(v)}</div>}
            <div
              className="ruby-barchart-bar"
              style={{
                height: `${(v / max) * 100}%`,
                background: `linear-gradient(180deg, ${accent}, color-mix(in oklch, ${accent}, transparent 60%))`,
                opacity: hover === i ? 1 : 0.85,
              }}
            />
            <div className="ruby-barchart-label">{labels[i]}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
