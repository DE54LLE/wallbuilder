import type { LayoutPlan, WallResult } from "./types";
import { snakeOrderForLayout, assignPortsNovaBounding } from "./mapping";

export type CabinetPixelResolver = (cab: { width_mm: number; height_mm: number }) => { pxW: number; pxH: number };

function computeWallPx(layout: LayoutPlan, pxOf: CabinetPixelResolver) {
  const cabs = layout.cabinets;

  // Sum pixel widths across the top row (y=0), ordered by x
  const topRow = cabs.filter(c => c.y_mm === 0).sort((a, b) => a.x_mm - b.x_mm);
  const wallPxW = topRow.reduce((sum, c) => sum + pxOf(c).pxW, 0);

  // Sum pixel heights down the left-most column (x=0), ordered by y
  const leftCol = cabs.filter(c => c.x_mm === 0).sort((a, b) => a.y_mm - b.y_mm);
  const wallPxH = leftCol.reduce((sum, c) => sum + pxOf(c).pxH, 0);

  return { wallPxW, wallPxH };
}

export function calcFromLayout(
  layout: LayoutPlan,
  pxOf: CabinetPixelResolver,
  maxPixelsPerPort: number,
  portsAvailable: number
): WallResult {
  const cabinetPixelsTotal = (w_mm: number, h_mm: number) => {
    const { pxW, pxH } = pxOf({ width_mm: w_mm, height_mm: h_mm });
    return pxW * pxH;
  };

  const totalPixels = layout.cabinets.reduce((sum, c) => sum + cabinetPixelsTotal(c.width_mm, c.height_mm), 0);

  const { wallPxW, wallPxH } = computeWallPx(layout, pxOf);

  // Build pixel coordinate maps along X and Y so we can compute bounding rectangles in pixels.
  // We derive column widths from any cabinet at a given x (prefer top-most), and row heights
  // from any cabinet at a given y (prefer left-most). This matches aligned cabinet grids.
  const cabs = layout.cabinets;
  const xPositions = Array.from(new Set(cabs.map(c => c.x_mm))).sort((a, b) => a - b);
  const yPositions = Array.from(new Set(cabs.map(c => c.y_mm))).sort((a, b) => a - b);

  const xPxStartByMm = new Map<number, number>();
  const xPxEndByMm = new Map<number, number>();
  {
    let acc = 0;
    for (const x of xPositions) {
      const sample = cabs
        .filter(c => c.x_mm === x)
        .sort((a, b) => a.y_mm - b.y_mm)[0];
      const { pxW } = pxOf(sample);
      xPxStartByMm.set(x, acc);
      acc += pxW;
      xPxEndByMm.set(x, acc);
    }
  }

  const yPxStartByMm = new Map<number, number>();
  const yPxEndByMm = new Map<number, number>();
  {
    let acc = 0;
    for (const y of yPositions) {
      const sample = cabs
        .filter(c => c.y_mm === y)
        .sort((a, b) => a.x_mm - b.x_mm)[0];
      const { pxH } = pxOf(sample);
      yPxStartByMm.set(y, acc);
      acc += pxH;
      yPxEndByMm.set(y, acc);
    }
  }

  // NOTE: parameter is intentionally loose to satisfy function type variance.
  const rectPxOf = (cab: any) => {
    const x0 = xPxStartByMm.get(cab.x_mm) ?? 0;
    const x1 = xPxEndByMm.get(cab.x_mm) ?? x0;
    const y0 = yPxStartByMm.get(cab.y_mm) ?? 0;
    const y1 = yPxEndByMm.get(cab.y_mm) ?? y0;
    return { x0, x1, y0, y1 };
  };

  const ordered = snakeOrderForLayout(layout);
  const withPorts = assignPortsNovaBounding(ordered, rectPxOf, maxPixelsPerPort);

  // Port requirement must follow NovaLCT bounding behaviour (not totalPixels/max).
  const portsRequired = withPorts.reduce((m, c) => Math.max(m, c.portIndex ?? 1), 1);

  const wiringPaths = Array.from(
    withPorts.reduce((m, cab) => {
      const k = cab.portIndex!;
      const arr = m.get(k) || [];
      arr.push({ ...cab, order: cab.order!, portIndex: cab.portIndex! });
      m.set(k, arr);
      return m;
    }, new Map<number, any[]>())
  )
    .sort((a, b) => a[0] - b[0])
    .map(([, arr]) => arr.sort((a, b) => a.order - b.order));


  return {
    wallPxW,
    wallPxH,
    totalPixels,
    portsRequired,
    portsAvailable,
    cabinets: withPorts.map(c => ({ ...c, order: c.order!, portIndex: c.portIndex! })),
    wiringPaths,
  };
}
