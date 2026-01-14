import React from "react";
import { CONTROLLERS } from "../features/controller/recommend";

export function ControllerPanel({
  portsAvailable,
  onPortsAvailable
}: {
  portsAvailable: number;
  onPortsAvailable: (n: number) => void;
}) {
  return (
    <div className="panel">
      <div className="panelHeader">
        <div className="title">Controller</div>
        <div className="badge">Ports</div>
      </div>
      <div className="panelBody">
        <div className="field">
          <label>Controller / ports available</label>
          <select value={portsAvailable} onChange={(e) => onPortsAvailable(Number(e.target.value))}>
            {CONTROLLERS.map(c => (
              <option key={c.name} value={c.ports}>
                {c.name} ({c.ports} ports)
              </option>
            ))}
          </select>
        </div>
        <div className="notice">Recommendation is shown in Preview under Bill of Materials.</div>
      </div>
    </div>
  );
}
