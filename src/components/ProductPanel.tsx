import React from "react";
import { useCatalog } from "../catalog/CatalogContext";
import type { Selection } from "../catalog/resolve";

export function ProductPanel({ value, onChange }: { value: Selection; onChange: (v: Selection) => void }) {
  const { catalog } = useCatalog();
  const family = catalog.families.find(f => f.id === value.familyId) ?? catalog.families[0];

  // union pitches across family
  const pitches = Array.from(new Set(family.cabinets.flatMap(c => c.variants.map(v => v.pitch_mm)))).sort((a,b)=>a-b);
  const pitch = pitches.includes(value.pitch) ? value.pitch : pitches[0];

  React.useEffect(() => {
    if (pitch !== value.pitch || family.id !== value.familyId) {
      onChange({ familyId: family.id, pitch });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [family.id, pitch]);

  return (
    <div className="panel">
      <div className="panelHeader">
        <div className="title">Product</div>
        <div className="badge">Auto cabinet mix</div>
      </div>
      <div className="panelBody">
        <div className="field">
          <label>Family</label>
          <select value={family.id} onChange={(e) => onChange({ familyId: e.target.value, pitch: value.pitch })}>
            {catalog.families.map(f => (
              <option key={f.id} value={f.id}>
                {f.name}{f.environment ? ` (${f.environment})` : ""}
              </option>
            ))}
          </select>
        </div>

        <div className="grid2">
          <div className="field">
            <label>Pitch</label>
            <select value={pitch} onChange={(e) => onChange({ ...value, pitch: Number(e.target.value) })}>
              {pitches.map(p => (
                <option key={p} value={p}>{p}mm</option>
              ))}
            </select>
          </div>

          <div className="notice">
            Cabinet size is chosen automatically to minimise cabinet count. Smaller cabinets are pushed to the right-hand side.
          </div>
        </div>
      </div>
    </div>
  );
}
