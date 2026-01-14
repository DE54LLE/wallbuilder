import React from "react";
import type { WallInput } from "../features/wall/types";

export function WallPanel({ value, onChange }: { value: WallInput; onChange: (v: WallInput) => void }) {
  return (
    <div className="panel">
      <div className="panelHeader">
        <div className="title">Wall</div>
        <div className="badge">{value.mode === "target" ? "Target size" : "Cabinet count"}</div>
      </div>
      <div className="panelBody">
        <div className="field">
          <label>Wall definition</label>
          <select value={value.mode} onChange={(e) => onChange({ ...value, mode: e.target.value as any })}>
            <option value="target">Target size (primary)</option>
            <option value="count">Cabinet count (manual)</option>
          </select>
        </div>

        {value.mode === "target" ? (
          <div className="grid2">
            <div className="field">
              <label>Target width (mm)</label>
              <input
                type="number"
                min={1}
                value={value.targetWidthMm}
                onChange={(e) => onChange({ ...value, targetWidthMm: Number(e.target.value) })}
              />
            </div>
            <div className="field">
              <label>Target height (mm)</label>
              <input
                type="number"
                min={1}
                value={value.targetHeightMm}
                onChange={(e) => onChange({ ...value, targetHeightMm: Number(e.target.value) })}
              />
            </div>
          </div>
        ) : (
          <div className="grid2">
            <div className="field">
              <label>Cabinets wide</label>
              <input
                type="number"
                min={1}
                value={value.cabinetsWide}
                onChange={(e) => onChange({ ...value, cabinetsWide: Number(e.target.value) })}
              />
            </div>
            <div className="field">
              <label>Cabinets high</label>
              <input
                type="number"
                min={1}
                value={value.cabinetsHigh}
                onChange={(e) => onChange({ ...value, cabinetsHigh: Number(e.target.value) })}
              />
            </div>
          </div>
        )}
<div className="hr" />

        <div className="grid2">
</div>
      </div>
    </div>
  );
}
