import React from "react";
import type { LayoutPlan, WallResult } from "../features/wall/types";
import { WallVisualizer } from "./WallVisualizer";
import { recommendController } from "../features/controller/recommend";
import { calcJumpers } from "../features/wiring/calcJumpers";

function tilesForCabinet(width_mm: number, height_mm: number) {
  // Default tile unit is 250x250mm where it fits cleanly (LM family etc).
  // UMini P uses a 600x337.5 cabinet built from 4x2 modules (8 modules per cabinet).
  // We treat modules as "tiles" for BOM counting.
  const isUmini = Math.abs(width_mm - 600) < 0.6 && Math.abs(height_mm - 337.5) < 0.6;
  if (isUmini) return 8;

  const tile = 250;
  const wUnits = width_mm / tile;
  const hUnits = height_mm / tile;
  const isInt = (n: number) => Math.abs(n - Math.round(n)) < 1e-9;
  if (!isInt(wUnits) || !isInt(hUnits)) return null;
  return Math.round(wUnits) * Math.round(hUnits);
}

function buildBom(layout: LayoutPlan) {
  const cabinetCounts: Record<string, { qty: number; tilesPerCab: number | null }> = {};
  let totalTiles = 0;
  let anyTiles = false;

  for (const c of layout.cabinets) {
    const key = `${c.width_mm}×${c.height_mm}mm`;
    const t = tilesForCabinet(c.width_mm, c.height_mm);
    if (t !== null) {
      anyTiles = true;
      totalTiles += t;
    }
    if (!cabinetCounts[key]) cabinetCounts[key] = { qty: 0, tilesPerCab: t };
    cabinetCounts[key].qty += 1;
  }

  const areaSqm = (layout.achievedWidthMm * layout.achievedHeightMm) / 1_000_000;
  const spareTiles = anyTiles ? Math.ceil(totalTiles * 0.03) : null;
  const sparesPer5sqm = Math.ceil(areaSqm / 5);

  return { cabinetCounts, totalTiles: anyTiles ? totalTiles : null, areaSqm, spareTiles, sparesPer5sqm };
}

export function PreviewPanel({
  title,
  subtitle,
  layout,
  result,
  targetWidthMm,
  targetHeightMm,
}: {
  title: string;
  subtitle: string;
  layout: LayoutPlan;
  result: WallResult;
  targetWidthMm?: number;
  targetHeightMm?: number;
}) {
  const over = result.portsRequired > result.portsAvailable;
  const recommendation = recommendController(result.portsRequired, result.totalPixels);
  const bom = buildBom(layout);
  const jumpers = calcJumpers(
    result.wiringPaths ||
      (() => {
        const map = new Map<number, any[]>();
        for (const c of result.cabinets) {
          const k = c.portIndex;
          const arr = map.get(k) || [];
          arr.push(c);
          map.set(k, arr);
        }
        return Array.from(map.entries())
          .sort((a, b) => a[0] - b[0])
          .map(([, arr]) => arr.slice().sort((a, b) => a.order - b.order));
      })()
  );

  return (
    <div className="panel">
      <div className="panelHeader">
        <div className="title">Preview</div>
        <div className="badge">Auto layout</div>
      </div>
      <div className="previewWrap">
        <div className="previewTop">
          <div>
            <div style={{ fontWeight: 900, fontSize: 16 }}>{title}</div>
            <div className="meta">{subtitle}</div>
          </div>
          <div className="badge">{over ? "Over capacity" : "Within capacity"}</div>
        </div>

        <WallVisualizer layout={layout} result={result} targetWidthMm={targetWidthMm} targetHeightMm={targetHeightMm} />

        <div className="kpiGrid">
          <div className="kpi">
            <div className="k">Wall pixels</div>
            <div className="v">
              {result.wallPxW.toLocaleString()} × {result.wallPxH.toLocaleString()}
            </div>
          </div>
          <div className="kpi">
            <div className="k">Total pixels</div>
            <div className="v">{result.totalPixels.toLocaleString()}</div>
          </div>
          <div className="kpi">
            <div className="k">Ports</div>
            <div className="v">
              {result.portsRequired} / {result.portsAvailable}
            </div>
          </div>
        </div>

        {targetWidthMm && targetHeightMm ? (
          <div className="notice">
            Target {Math.round(targetWidthMm)}×{Math.round(targetHeightMm)}mm → Achieved{" "}
            {Math.round(layout.achievedWidthMm)}×{Math.round(layout.achievedHeightMm)}mm (
            <span style={{ color: "var(--accent)" }}>
              +{Math.round(layout.overshootWidthMm)} / +{Math.round(layout.overshootHeightMm)}mm
            </span>
            )
          </div>
        ) : (
          <div className="notice">
            Achieved size: {Math.round(layout.achievedWidthMm)}×{Math.round(layout.achievedHeightMm)}mm
          </div>
        )}

        <div className="panel" style={{ borderRadius: 16 }}>
          <div className="panelHeader">
            <div className="title">Bill of Materials</div>
            <div className="badge">Draft</div>
          </div>
          <div className="panelBody" style={{ padding: 12, display: "grid", gap: 10 }}>
            {recommendation ? (
              <div className="notice">
                Recommended controller (rack build friendly): <strong>{recommendation.name}</strong> ({recommendation.ports} ports)
              </div>
            ) : (
              <div className="notice warn">
                Controller (rack-friendly set): no single option supports {result.portsRequired} ports. Consider multiple controllers.
              </div>
            )}

            <div className="notice" style={{ display: "grid", gap: 8 }}>
              <div style={{ fontWeight: 800, color: "var(--text)" }}>Cabinets</div>
              {Object.entries(bom.cabinetCounts)
                .sort((a, b) => b[1].qty - a[1].qty)
                .map(([k, v]) => (
                  <div key={k} style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
                    <span>{v.qty}× {k}</span>
                    <span className="smallCaps">tiles: {v.tilesPerCab === null ? "n/a" : v.qty * v.tilesPerCab}</span>
                  </div>
                ))}

              {bom.totalTiles !== null ? (
                <div style={{ display: "flex", justifyContent: "space-between", gap: 10, paddingTop: 6, borderTop: "1px solid var(--border)" }}>
                  <span style={{ fontWeight: 800, color: "var(--text)" }}>Total tiles</span>
                  <span style={{ fontWeight: 800, color: "var(--text)" }}>{bom.totalTiles}</span>
                </div>
              ) : null}
            </div>

            <div className="notice" style={{ display: "grid", gap: 8 }}>
              <div style={{ fontWeight: 800, color: "var(--text)" }}>Spares (default)</div>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
                <span>Wall area</span>
                <span style={{ fontWeight: 800, color: "var(--text)" }}>{bom.areaSqm.toFixed(2)} sqm</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
                <span>Spare tiles (3%)</span>
                <span className="smallCaps">{bom.spareTiles === null ? "n/a" : bom.spareTiles}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 10, paddingTop: 6, borderTop: "1px solid var(--border)" }}>
                <span>Spare PSU (installed in cabinets)</span>
                <span className="smallCaps">{bom.sparesPer5sqm} (1 per 5sqm)</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
                <span>Spare hub card (installed in cabinets)</span>
                <span className="smallCaps">{bom.sparesPer5sqm} (1 per 5sqm)</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
                <span>Spare receiving card (installed in cabinets)</span>
                <span className="smallCaps">{bom.sparesPer5sqm} (1 per 5sqm)</span>
              </div>
            </div>

            <div className="notice">
              Next: power/data accessories, structure, trims, flight cases, and labour notes.
            <div className="notice" style={{ display: "grid", gap: 8 }}>
              <div style={{ fontWeight: 800 }}>Data (internal cabinet jumpers)</div>
              <div>CAT6 0.5m × {jumpers.len_05}</div>
              <div>CAT6 1.0m × {jumpers.len_10}</div>
              <div>CAT6 1.5m × {jumpers.len_15}</div>
            </div>
            <div className="notice">
              <div style={{ fontWeight: 800 }}>Exclusions (by main contractor)</div>
              <ul>
                <li>Rack to screen CAT6 data cables</li>
                <li>Rack build, power distribution, protection, and thermal management</li>
                <li>Signal testing, certification, and commissioning access</li>
                <li>Cable containment, routing approvals, and building compliance</li>
                <li>Network infrastructure (switching, VLANs, uplinks where required)</li>
                <li>As-built documentation and labelling</li>
              </ul>
            </div>
            </div>
          </div>
        </div>

        {layout.rotatedCabinets > 0 ? (
          <div className="notice warn">
            Rotation used: {layout.rotatedCabinets} cabinet(s) (uniform orientation). Consider turning rotation off unless this is genuinely necessary.
          </div>
        ) : null}

        {over ? (
          <div className="notice warn">
            Wall requires {result.portsRequired} ports at the current limit. Increase ports, reduce wall size, or adjust the target.
          </div>
        ) : null}
      </div>
    </div>
  );
}
