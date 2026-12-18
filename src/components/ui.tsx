import React from "react";
import { DNSP, PCOL, colorFor, lum, type Rack } from "../shared";

/* ---------------- small UI parts ---------------- */
export function Logo({ n, size = 32 }: { n: string; size?: number }) {
  const w = String(n)
      .split(/[-_ .]+/)
      .filter(Boolean),
    ini = (
      w.length > 1 ? w[0][0] + w[1][0] : String(n).slice(0, 2)
    ).toUpperCase();
  return (
    <span
      className="ot-lg"
      style={
        {
          "--s": size + "px",
          background: PCOL[n] || DNSP[n] || colorFor(n),
        } as React.CSSProperties
      }
      aria-hidden="true"
    >
      {ini}
    </span>
  );
}
export function Elevation({
  rack,
  onBack,
}: {
  rack: Rack;
  onBack: () => void;
}) {
  return (
    <div className="ot-elev">
      <div className="ot-eh">
        <Logo n={rack.h} size={34} />
        <div>
          <b>{rack.h} rack</b>
          <code>Public IP {rack.ip}</code>
        </div>
        <span>
          {rack.items.length} container{rack.items.length === 1 ? "" : "s"} ·{" "}
          {/* {fmt(rack.sub)}/mo */}
        </span>
      </div>
      <div className="ot-frame">
        <div className="ot-row sw">
          <i />
          <b>Switch / uplink</b>
          <code>{rack.ip}</code>
          {rack.extra.map((d) => (
            <em key={d}>{d}</em>
          ))}
        </div>
        {rack.items.map((it) => {
          const dk = lum(it.color) > 0.5;
          return (
            <div
              key={it.n}
              className="ot-row"
              style={{
                background: it.color,
                color: dk ? "#0a1f7a" : "#fff",
                outline: it.high ? "2px solid #ff5a50" : "none",
              }}
            >
              <i />
              <b>{it.n}</b>
              <code>{it.ip}</code>
              {it.domains.map((d) => (
                <em key={d}>{d}</em>
              ))}
            </div>
          );
        })}
        {!rack.items.length && (
          <div className="ot-row empty">
            Drag an app onto this rack to fill it
          </div>
        )}
      </div>
      <button type="button" className="ot-zb" onClick={onBack}>
        ← All racks
      </button>
    </div>
  );
}
