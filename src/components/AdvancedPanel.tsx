import React, { useMemo, useState } from "react";
import type { WallInput } from "../features/wall/types";
import { CONTROLLERS } from "../features/controller/recommend";
import { ExportPanel } from "./ExportPanel";

export function AdvancedPanel({
  wall,
  onWallChange,
  exportPayload,
  filenameBase,
}: {
  wall: WallInput;
  onWallChange: (v: WallInput) => void;
  exportPayload: any;
  filenameBase: string;
}) {
  const [open, setOpen] = useState(false);

  const controllerOverride = useMemo(() => {
    const match = CONTROLLERS.find((c) => c.ports === wall.portsAvailable);
    return match?.ports ?? wall.portsAvailable;
  }, [wall.portsAvailable]);

  return (
    <div className="panel" style={{ marginTop: 14 }}>
      <div className="panelHeader" style={{ cursor: "pointer" }} onClick={() => setOpen(!open)}>
        <div className="title">Advanced features</div>
        <div className="badge">{open ? "Open" : "Collapsed"}</div>
      </div>

      {open ? (
        <div className="panelBody" style={{ display: "grid", gap: 12 }}>
          <div className="field">
            <label>Rotate entire build</label>
            <div className="row" style={{ display: "flex", gap: 10, alignItems: "center" }}>
              <input
                type="checkbox"
                checked={wall.allowRotation}
                onChange={(e) => onWallChange({ ...wall, allowRotation: e.target.checked })}
              />
              <span className="meta">Only use in extreme cases. All cabinets remain uniform orientation.</span>
            </div>
          </div>

          <div className="field">
            <label>Controller override</label>
            <select
              value={controllerOverride}
              onChange={(e) => onWallChange({ ...wall, portsAvailable: Number(e.target.value) })}
            >
              {CONTROLLERS.map((c) => (
                <option key={c.name} value={c.ports}>
                  {c.name} ({c.ports} ports)
                </option>
              ))}
            </select>
            <div className="notice" style={{ marginTop: 8 }}>
              Override sets available ports. Default wiring limit is fixed at 650,000 pixels per port.
            </div>
          </div>

          <div className="field">
            <label>Export</label>
            <div className="notice" style={{ marginBottom: 10 }}>
              Export your current layout, wiring and BOM snapshot for sharing.
            </div>
            <ExportPanel payload={exportPayload} filenameBase={filenameBase} />
          </div>
        </div>
      ) : null}
    </div>
  );
}
