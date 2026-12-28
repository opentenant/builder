import React from "react";
import type { Platform } from "../api/platform";
import { usePlaceApp } from "../hooks/usePlaceApp";
import type { Rack } from "../shared";

export function RackInspector({
  API,
  rack,
  selected,
  onSelect,
  onBack,
}: {
  API?: Platform["api"];
  rack: Rack;
  selected: string | null;
  onSelect: (n: string | null) => void;
  onBack: () => void;
}) {
  const { unplace } = usePlaceApp({ API });
  const tenant = rack.items.find((x) => x.n === selected);
  return (
    <div className="ot-insp">
      <button type="button" className="ot-zb" onClick={onBack}>
        All racks
      </button>
      <b>{rack.h}</b>
      <span>
        {rack.items.length
          ? "Drag to rotate. Select a tenant."
          : "No tenants deployed yet."}
      </span>
      <div className="ot-bar">
        {rack.items.map((it) => (
          <button
            type="button"
            key={it.n}
            aria-pressed={it.n === selected}
            className={"ot-zb" + (it.n === selected ? " on" : "")}
            onClick={() => onSelect(it.n)}
          >
            {it.n}
          </button>
        ))}
      </div>
      {tenant && (
        <>
          <span>{tenant.domains.join(", ") || "No domain bound"}</span>
          <button
            type="button"
            className="ot-rp"
            onClick={() => {
              unplace(tenant.n);
              onSelect(null);
            }}
          >
            Remove {tenant.n}
          </button>
        </>
      )}
    </div>
  );
}
