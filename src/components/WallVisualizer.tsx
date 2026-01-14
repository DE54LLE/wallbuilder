import React, { useMemo } from "react";
import type { LayoutPlan, WallResult } from "../features/wall/types";
import { portColor, portFill } from "./portColors";

type Pt = { x: number; y: number };

function trianglePoints(p: Pt, dir: Pt, size: number) {
  const len = Math.hypot(dir.x, dir.y) || 1;
  const ux = dir.x / len;
  const uy = dir.y / len;

  // Tip forward, base behind
  const tip: Pt = { x: p.x + ux * size, y: p.y + uy * size };
  const baseCenter: Pt = { x: p.x - ux * size * 0.8, y: p.y - uy * size * 0.8 };

  // Perpendicular for base width
  const px = -uy;
  const py = ux;
  const half = size * 0.65;

  const a: Pt = { x: baseCenter.x + px * half, y: baseCenter.y + py * half };
  const b: Pt = { x: baseCenter.x - px * half, y: baseCenter.y - py * half };

  return `${tip.x},${tip.y} ${a.x},${a.y} ${b.x},${b.y}`;
}

export function WallVisualizer({
  layout,
  result,
  targetWidthMm,
  targetHeightMm,
}: {
  layout: LayoutPlan;
  result: WallResult;
  targetWidthMm?: number;
  targetHeightMm?: number;
}) {
  const achievedWidthMm = layout.achievedWidthMm;
  const achievedHeightMm = layout.achievedHeightMm;

  const viewW = 1000;
  const viewH = 620;
  const pad = 50;

  const scale = Math.min((viewW - pad * 2) / achievedWidthMm, (viewH - pad * 2) / achievedHeightMm);
  const wallPxW = achievedWidthMm * scale;
  const wallPxH = achievedHeightMm * scale;
  const originX = (viewW - wallPxW) / 2;
  const originY = (viewH - wallPxH) / 2;

  const targetRect = useMemo(() => {
    if (!targetWidthMm || !targetHeightMm) return null;
    const tw = Math.min(targetWidthMm, achievedWidthMm) * scale;
    const th = Math.min(targetHeightMm, achievedHeightMm) * scale;
    return { x: originX, y: originY, w: tw, h: th };
  }, [targetWidthMm, targetHeightMm, achievedWidthMm, achievedHeightMm, scale, originX, originY]);

  // Group ordered cabinets by port
  const byPort = useMemo(() => {
    const map = new Map<number, { pts: Pt[]; order: number[] }>();
    const ordered = result.cabinets.slice().sort((a, b) => a.order - b.order);

    for (const c of ordered) {
      const cx = originX + (c.x_mm + c.width_mm / 2) * scale;
      const cy = originY + (c.y_mm + c.height_mm / 2) * scale;
      const p = c.portIndex;
      const entry = map.get(p) ?? { pts: [], order: [] };
      entry.pts.push({ x: cx, y: cy });
      entry.order.push(c.order);
      map.set(p, entry);
    }

    return Array.from(map.entries()).sort((a, b) => a[0] - b[0]);
  }, [result.cabinets, originX, originY, scale]);

  return (
    <div style={{ border: "1px solid var(--border)", borderRadius: 16, overflow: "hidden", background: "rgba(0,0,0,0.18)" }}>
      <svg viewBox={`0 0 ${viewW} ${viewH}`} width="100%" height="420" role="img">
        {targetRect ? (
          <rect
            x={targetRect.x}
            y={targetRect.y}
            width={targetRect.w}
            height={targetRect.h}
            fill="none"
            stroke="rgba(110,231,255,0.75)"
            strokeWidth="3"
            strokeDasharray="10 8"
          />
        ) : null}

        <rect x={originX} y={originY} width={wallPxW} height={wallPxH} fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth="2" />

        {result.cabinets.map((c) => {
          const x = originX + c.x_mm * scale;
          const y = originY + c.y_mm * scale;
          const w = c.width_mm * scale;
          const h = c.height_mm * scale;
          const showText = w > 80 && h > 50;
          const p = c.portIndex;

          return (
            <g key={`${c.x_mm}-${c.y_mm}-${c.width_mm}-${c.height_mm}`}>
              <rect x={x} y={y} width={w} height={h} rx="10" ry="10" fill={portFill(p)} stroke={portColor(p)} strokeWidth="2" opacity="0.95">
                <title>{`P${p} • Order ${c.order} • ${c.width_mm}x${c.height_mm}mm${c.rotated ? " • Rotated" : ""}`}</title>
              </rect>
              {showText ? (
                <>
                  <text x={x + 10} y={y + 22} fontSize="16" fill="rgba(255,255,255,0.9)" style={{ fontWeight: 800 }}>{`P${p}`}</text>
                  <text x={x + 10} y={y + 42} fontSize="13" fill="rgba(255,255,255,0.7)">{`#${c.order}`}</text>
                </>
              ) : null}
            </g>
          );
        })}

        {/* Per-port snake wiring */}
        {byPort.map(([port, data]) => {
          const pts = data.pts;
          if (pts.length < 2) return null;

          const pointsStr = pts.map((p) => `${p.x},${p.y}`).join(" ");
          const startDir = { x: pts[1].x - pts[0].x, y: pts[1].y - pts[0].y };
          const endDir = { x: pts[pts.length - 1].x - pts[pts.length - 2].x, y: pts[pts.length - 1].y - pts[pts.length - 2].y };

          const triSize = 10;

          return (
            <g key={`wire-${port}`}>
              <polyline
                points={pointsStr}
                fill="none"
                stroke={portColor(port)}
                strokeWidth="3"
                strokeLinejoin="round"
                strokeLinecap="round"
                opacity="0.9"
              />
              {/* Start marker (green triangle) */}
              <polygon points={trianglePoints(pts[0], startDir, triSize)} fill="#22c55e" stroke="rgba(0,0,0,0.25)" strokeWidth="1" />
              {/* End marker (red triangle) */}
              <polygon points={trianglePoints(pts[pts.length - 1], endDir, triSize)} fill="#ef4444" stroke="rgba(0,0,0,0.25)" strokeWidth="1" />
            </g>
          );
        })}
      </svg>

      <div style={{ padding: 12, display: "flex", gap: 14, flexWrap: "wrap", color: "var(--muted)", fontSize: 12 }}>
        <div>
          <strong style={{ color: "var(--text)" }}>Achieved:</strong> {Math.round(achievedWidthMm)}×{Math.round(achievedHeightMm)}mm
        </div>
        {targetWidthMm && targetHeightMm ? (
          <div>
            <strong style={{ color: "var(--text)" }}>Target:</strong> {Math.round(targetWidthMm)}×{Math.round(targetHeightMm)}mm
          </div>
        ) : null}
        <div>
          <strong style={{ color: "var(--text)" }}>Cabinets:</strong> {layout.totalCabinets}
        </div>
        <div className="smallCaps">fill = port group • line = per-port snake • ▲ green=start • ▲ red=end</div>
      </div>
    </div>
  );
}
