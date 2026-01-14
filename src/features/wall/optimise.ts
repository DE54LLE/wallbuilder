import type { LayoutPlan, PlacedCabinet } from "./types";
import type { Family } from "../../catalog/types";

type CabType = { width_mm: number; height_mm: number; rotated: boolean };

function uniqueNumbers(nums: number[]) {
  return Array.from(new Set(nums)).sort((a, b) => a - b);
}

type Cost = { count: number; rotated: number };

function mmScale(values: number[]) {
  // Support 0.5mm granularity (e.g. 337.5mm UMini cabinets).
  const needsHalf = values.some(v => Math.abs(v * 2 - Math.round(v * 2)) < 1e-6 && Math.abs(v - Math.round(v)) > 1e-6);
  return needsHalf ? 2 : 1;
}
const toI = (mm: number, s: number) => Math.round(mm * s);

function better(a: Cost, b: Cost) {
  return a.count < b.count || (a.count === b.count && a.rotated < b.rotated);
}

// DP: min cabinets to reach EXACT height, with tie-break minimizing rotated cabinets
function minPiecesExact(targetMm: number, pieces: { h: number; rotated: boolean }[]) {
  if (pieces.length === 0) return null;

  const s = mmScale([targetMm, ...pieces.map(p => p.h)]);
  const target = toI(targetMm, s);

  const dp: Cost[] = Array.from({ length: target + 1 }, () => ({
    count: Number.POSITIVE_INFINITY,
    rotated: Number.POSITIVE_INFINITY,
  }));
  const prev: { pieceH: number; rotated: boolean }[] = Array.from({ length: target + 1 }, () => ({
    pieceH: -1,
    rotated: false,
  }));

  dp[0] = { count: 0, rotated: 0 };

  for (let h = 1; h <= target; h++) {
    for (const p of pieces) {
      const ph = toI(p.h, s);
      if (ph <= 0) continue;
      if (h - ph < 0) continue;

      const prevCost = dp[h - ph];
      const cand: Cost = { count: prevCost.count + 1, rotated: prevCost.rotated + (p.rotated ? 1 : 0) };

      if (Number.isFinite(prevCost.count) && better(cand, dp[h])) {
        dp[h] = cand;
        prev[h] = { pieceH: ph, rotated: p.rotated };
      }
    }
  }

  if (!Number.isFinite(dp[target].count)) return null;

  const chosen: { h: number; rotated: boolean }[] = [];
  let cur = target;
  while (cur > 0) {
    const step = prev[cur];
    if (!step || step.pieceH <= 0) break;
    chosen.push({ h: step.pieceH / s, rotated: step.rotated });
    cur -= step.pieceH;
  }

  return { cost: dp[target], parts: chosen };
}

function buildColumn(x_mm: number, colWidth: number, achievedHeight: number, types: CabType[]) {
  const pieces = types.filter(t => t.width_mm === colWidth).map(t => ({ h: t.height_mm, rotated: t.rotated }));
  const res = minPiecesExact(achievedHeight, pieces);
  if (!res) return null;

  // Prefer taller pieces first within the column (site-friendly)
  const parts = [...res.parts].sort((a, b) => b.h - a.h);

  const cabs: PlacedCabinet[] = [];
  let y = 0;
  for (const part of parts) {
    cabs.push({ x_mm, y_mm: y, width_mm: colWidth, height_mm: part.h, rotated: part.rotated });
    y += part.h;
  }
  return { cost: res.cost, cabinets: cabs };
}

function solveWithTypes(family: Family, W: number, H: number, types: CabType[]): LayoutPlan | null {
  const widths = uniqueNumbers(types.map(t => t.width_mm)).sort((a, b) => b - a); // wide -> narrow
  const allHeights = uniqueNumbers(types.map(t => t.height_mm));
  const maxHeight = Math.max(...allHeights);

  const maxExtraH = maxHeight * 2;
  const candidateHeights: number[] = [];
  for (let ah = H; ah <= H + maxExtraH; ah++) candidateHeights.push(ah);

  const candidates: { total: Cost; overshoot: number; plan: LayoutPlan }[] = [];
  const maxColumns = 60;

  function searchColumns(prefix: number[], sum: number, startIdx: number) {
    if (prefix.length > maxColumns) return;
    if (sum >= W) {
      evaluate(prefix);
      return;
    }
    for (let i = startIdx; i < widths.length; i++) {
      searchColumns([...prefix, widths[i]], sum + widths[i], i); // same or narrower to the right
    }
  }

  function evaluate(colWidths: number[]) {
    for (const achievedHeight of candidateHeights) {
      let total: Cost = { count: 0, rotated: 0 };
      const columns: { w: number; cabs: PlacedCabinet[]; cost: Cost }[] = [];
      let ok = true;

      for (const w of colWidths) {
        const col = buildColumn(0, w, achievedHeight, types);
        if (!col) { ok = false; break; }
        total = { count: total.count + col.cost.count, rotated: total.rotated + col.cost.rotated };
        columns.push({ w, cabs: col.cabinets, cost: col.cost });
      }
      if (!ok) continue;

      // Wider columns left; within same width, taller-average left (keeps smaller to right where possible)
      const scored = columns.map((c) => {
        const avg = c.cabs.reduce((a, b) => a + b.height_mm, 0) / c.cabs.length;
        return { ...c, avg };
      });
      scored.sort((a, b) => (b.w - a.w) || (b.avg - a.avg));

      let x = 0;
      const placed: PlacedCabinet[] = [];
      for (const col of scored) {
        for (const cab of col.cabs) {
          placed.push({ ...cab, x_mm: x, y_mm: cab.y_mm, width_mm: col.w, height_mm: cab.height_mm, rotated: cab.rotated });
        }
        x += col.w;
      }

      const rotatedCabinets = placed.reduce((n, c) => n + (c.rotated ? 1 : 0), 0);

      const plan: LayoutPlan = {
        achievedWidthMm: x,
        achievedHeightMm: achievedHeight,
        cabinets: placed,
        totalCabinets: total.count,
        overshootWidthMm: x - W,
        overshootHeightMm: achievedHeight - H,
        rotatedCabinets,
      };

      const overshootScore = plan.overshootWidthMm + plan.overshootHeightMm;
      candidates.push({ total, overshoot: overshootScore, plan });
    }
  }

  // Start search with widest width as first option
  searchColumns([], 0, 0);

  if (!candidates.length) return null;

  candidates.sort((a, b) => {
    const aw = a.plan.overshootWidthMm;
    const bw = b.plan.overshootWidthMm;
    const ah = a.plan.overshootHeightMm;
    const bh = b.plan.overshootHeightMm;

    const aSum = aw + ah;
    const bSum = bw + bh;

    return (
      aw - bw ||
      ah - bh ||
      a.total.count - b.total.count ||
      aSum - bSum
    );
  });

  return candidates[0].plan;
}

/**
 * IMPORTANT: "allowRotation" means "rotate the entire build", not mix-and-match.
 * This matches on-site build reality: all cabinets remain in the same orientation.
 */
export function optimiseLayoutForTarget(
  family: Family,
  targetWidthMm: number,
  targetHeightMm: number,
  allowRotation: boolean
): LayoutPlan {
  const W = Math.max(1, Math.round(targetWidthMm));
  const H = Math.max(1, Math.round(targetHeightMm));

  const baseTypes: CabType[] = family.cabinets.map(c => ({ width_mm: c.width_mm, height_mm: c.height_mm, rotated: false }));
  const rotTypes: CabType[] = family.cabinets.map(c => ({ width_mm: c.height_mm, height_mm: c.width_mm, rotated: true }));

  // Always compute the non-rotated solution.
  const basePlan = solveWithTypes(family, W, H, baseTypes);

  // If rotation is allowed, compute the fully-rotated solution too (uniform orientation).
  const rotPlan = allowRotation ? solveWithTypes(family, W, H, rotTypes) : null;

  if (!basePlan && !rotPlan) {
    throw new Error(`No feasible cabinet layout found for ${family.name}. Check cabinet sizes in catalogue.`);
  }
  if (basePlan && !rotPlan) return basePlan;
  if (!basePlan && rotPlan) return rotPlan;

  // Choose best by: minimise overshoot width first (avoids doubling cabinet width for narrow walls),
  // then overshoot height, then cabinets, then overshoot sum. Tie-break: prefer non-rotated.
  const a = basePlan!;
  const b = rotPlan!;

  const aSum = a.overshootWidthMm + a.overshootHeightMm;
  const bSum = b.overshootWidthMm + b.overshootHeightMm;

  if (a.overshootWidthMm !== b.overshootWidthMm) return a.overshootWidthMm < b.overshootWidthMm ? a : b;
  if (a.overshootHeightMm !== b.overshootHeightMm) return a.overshootHeightMm < b.overshootHeightMm ? a : b;
  if (a.totalCabinets !== b.totalCabinets) return a.totalCabinets < b.totalCabinets ? a : b;
  if (aSum !== bSum) return aSum < bSum ? a : b;

  return a;
}
