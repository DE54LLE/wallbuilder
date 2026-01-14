import type { LayoutPlan, PlacedCabinet } from "./types";

/**
 * Build a "horizontal snake" order for arbitrary cabinet rectangles.
 * We use row bands defined by all unique y edges. For each band, we order cabinets by x (LTR or RTL).
 * Each cabinet gets an order based on the first band it appears in (its top edge).
 */
export function snakeOrderForLayout(plan: LayoutPlan): Required<PlacedCabinet>[] {
  const cabs = plan.cabinets.map(c => ({...c})) as Required<PlacedCabinet>[];

  // Row bands from unique y positions (tops)
  const tops = Array.from(new Set(cabs.map(c => c.y_mm))).sort((a,b)=>a-b);
  const byTop = new Map<number, Required<PlacedCabinet>[]>();

  for (const t of tops) byTop.set(t, []);
  for (const c of cabs) {
    const arr = byTop.get(c.y_mm);
    if (arr) arr.push(c);
  }

  let order = 1;
  for (let r = 0; r < tops.length; r++) {
    const t = tops[r];
    const row = byTop.get(t) ?? [];
    // snake direction by row index
    row.sort((a,b)=>a.x_mm - b.x_mm);
    const seq = (r % 2 === 0) ? row : [...row].reverse();
    for (const cab of seq) {
      if (!cab.order) cab.order = order++;
    }
  }

  // Any cabinets that didn't get an order (shouldn't happen) get appended
  for (const cab of cabs) {
    if (!cab.order) cab.order = order++;
  }

  // Return sorted by order
  return cabs.sort((a,b)=>a.order - b.order);
}

/**
 * Assign port indices using NovaLCT-style *bounding rectangle* capacity.
 *
 * NovaLCT does not "sum" cabinet pixels when a port spans multiple rows/cols.
 * It effectively budgets by the smallest rectangle that contains all cabinets
 * on that port: (maxWidthPx × maxHeightPx).
 */
export function assignPortsNovaBounding(
  cabsOrdered: Required<PlacedCabinet>[],
  rectPxOf: (cab: Required<PlacedCabinet>) => { x0: number; x1: number; y0: number; y1: number },
  maxPixelsPerPort: number
) {
  // Helpers
  const novaPixelsForBounds = (aMinX: number, aMaxX: number, aMinY: number, aMaxY: number) => {
    const w = aMaxX - aMinX;
    const h = aMaxY - aMinY;
    return w * h;
  };

  const boundsFor = (group: Required<PlacedCabinet>[]) => {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const cab of group) {
      const r = rectPxOf(cab);
      minX = Math.min(minX, r.x0);
      maxX = Math.max(maxX, r.x1);
      minY = Math.min(minY, r.y0);
      maxY = Math.max(maxY, r.y1);
    }
    const nova = (group.length === 0) ? 0 : novaPixelsForBounds(minX, maxX, minY, maxY);
    return { minX, maxX, minY, maxY, nova };
  };

  /**
   * Edge-strip optimisation (Nova-friendly):
   *
   * If the right-most column of cabinets forms a vertical strip whose Nova
   * bounding rectangle is within capacity, we allocate it as its own dedicated
   * port group. This often happens in "mixed cabinet" layouts where the last
   * column is narrower (eg 750×250) and can fit comfortably on one port.
   *
   * This is still Nova-legal because each port is a clean rectangle. It also
   * reduces awkward "orphan" single-cabinet ports and can reduce total ports.
   */
  const maybeExtractRightEdgeStrip = () => {
    if (cabsOrdered.length < 2) return null;

    // IMPORTANT:
    // Using raw x_mm equality is brittle in achieved-size layouts where positions
    // can be fractional/rounded. Identify the strip by the TRUE right edge in
    // pixel-space (rectPxOf), with a small tolerance.
    const maxX1 = Math.max(...cabsOrdered.map(c => rectPxOf(c).x1));
    const TOL = 2; // px tolerance for rounding

    // Total wall width (px) to keep strip widths sensible.
    const totalBounds = boundsFor(cabsOrdered);
    const totalW = Math.max(1, totalBounds.maxX - totalBounds.minX);

    // Build distinct x0 "bands" in pixel space.
    const bandXs = Array.from(
      new Set(cabsOrdered.map(c => rectPxOf(c).x0).sort((a, b) => a - b))
    );

    // Candidate bands are those that are near the right edge (their x1 reaches maxX1).
    const bandReachesRight = (x0: number) => {
      const sample = cabsOrdered.find(c => rectPxOf(c).x0 === x0);
      if (!sample) return false;
      return Math.abs(rectPxOf(sample).x1 - maxX1) <= TOL;
    };

    // Start from the rightmost band and allow multi-column strips.
    // We'll test k=1..3 bands (usually enough for real-world builds) and pick
    // the widest strip that still behaves like a true vertical edge strip.
    const rightBands = bandXs.filter(bandReachesRight).sort((a, b) => b - a);
    if (rightBands.length === 0) {
      // Fallback: take any cabinets whose x1 hits the right edge.
      rightBands.push(...bandXs.filter(x0 => {
        const c = cabsOrdered.find(cc => rectPxOf(cc).x0 === x0);
        return c ? Math.abs(rectPxOf(c).x1 - maxX1) <= TOL : false;
      }).sort((a,b)=>b-a));
    }

    const allYs = Array.from(new Set(cabsOrdered.map(c => c.y_mm))).sort((a, b) => a - b);

    const buildStripFromBands = (k: number) => {
      const bands = new Set(rightBands.slice(0, k));
      const strip = cabsOrdered.filter(c => bands.has(rectPxOf(c).x0) && Math.abs(rectPxOf(c).x1 - maxX1) <= TOL);
      if (strip.length < 2) return null;

      // Strip must span a meaningful portion of row bands.
      const ys = Array.from(new Set(strip.map(c => c.y_mm))).sort((a, b) => a - b);
      if (ys.length / Math.max(1, allYs.length) < 0.6) return null;

      const b = boundsFor(strip);
      const stripW = Math.max(1, b.maxX - b.minX);
      // Avoid extracting something that's basically half the wall.
      if (stripW / totalW > 0.45) return null;

      return { strip, bounds: b };
    };

    let best: { strip: Required<PlacedCabinet>[]; bounds: ReturnType<typeof boundsFor> } | null = null;
    for (let k = 1; k <= Math.min(3, rightBands.length); k++) {
      const candidate = buildStripFromBands(k);
      if (!candidate) continue;
      // Prefer the largest usable strip (more cabinets extracted) even if it needs
      // to be split into multiple ports later.
      if (!best || candidate.strip.length > best.strip.length) best = candidate;
    }

    if (!best) return null;

    // Split the strip into one or more groups that each fit under Nova capacity.
    // We preserve global snake order to keep pathing consistent.
    const stripSet = new Set(best.strip);
    const stripOrdered = cabsOrdered.filter(c => stripSet.has(c));

    // Local bounds include helper (cannot use includeInBounds declared later).
    const include = (
      cab: Required<PlacedCabinet>,
      b: { minX: number; maxX: number; minY: number; maxY: number; nova: number }
    ) => {
      const r = rectPxOf(cab);
      const nextMinX = Math.min(b.minX, r.x0);
      const nextMaxX = Math.max(b.maxX, r.x1);
      const nextMinY = Math.min(b.minY, r.y0);
      const nextMaxY = Math.max(b.maxY, r.y1);
      const nextNova = novaPixelsForBounds(nextMinX, nextMaxX, nextMinY, nextMaxY);
      return { minX: nextMinX, maxX: nextMaxX, minY: nextMinY, maxY: nextMaxY, nova: nextNova };
    };

    const stripGroups: Required<PlacedCabinet>[][] = [];
    let cur: Required<PlacedCabinet>[] = [];
    let curB = { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity, nova: 0 };
    for (const cab of stripOrdered) {
      if (cur.length === 0) {
        cur = [cab];
        curB = boundsFor(cur);
        continue;
      }
      const nb = include(cab, curB);
      if (nb.nova > maxPixelsPerPort) {
        stripGroups.push(cur);
        cur = [cab];
        curB = boundsFor(cur);
      } else {
        cur.push(cab);
        curB = nb;
      }
    }
    if (cur.length) stripGroups.push(cur);

    // Only extract if at least one strip group is meaningful.
    const extractedCount = stripGroups.reduce((s, g) => s + g.length, 0);
    if (extractedCount < 2) return null;

    const main = cabsOrdered.filter(c => !stripSet.has(c));
    return { stripGroups, main };
  };

  // 1) Optional pre-partition: extract a right-edge strip if it fits neatly on one port.
  const extracted = maybeExtractRightEdgeStrip();
  const primaryOrder = extracted?.main ?? cabsOrdered;
  const rightStripGroups = extracted?.stripGroups ?? null;

  // 2) Greedy grouping by Nova bounding rectangle capacity
  const groups: Required<PlacedCabinet>[][] = [];
  let current: Required<PlacedCabinet>[] = [];
  let curBounds = { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity, nova: 0 };

  const includeInBounds = (cab: Required<PlacedCabinet>, b: typeof curBounds) => {
    const r = rectPxOf(cab);
    const nextMinX = Math.min(b.minX, r.x0);
    const nextMaxX = Math.max(b.maxX, r.x1);
    const nextMinY = Math.min(b.minY, r.y0);
    const nextMaxY = Math.max(b.maxY, r.y1);
    const nextNova = novaPixelsForBounds(nextMinX, nextMaxX, nextMinY, nextMaxY);
    return { minX: nextMinX, maxX: nextMaxX, minY: nextMinY, maxY: nextMaxY, nova: nextNova };
  };

  for (const cab of primaryOrder) {
    if (current.length === 0) {
      current = [cab];
      curBounds = boundsFor(current);
      continue;
    }
    const nextBounds = includeInBounds(cab, curBounds);
    if (nextBounds.nova > maxPixelsPerPort) {
      groups.push(current);
      current = [cab];
      curBounds = boundsFor(current);
    } else {
      current.push(cab);
      curBounds = nextBounds;
    }
  }
  if (current.length) groups.push(current);

  // 2b) Rectangularity sanity pass:
  // If a group forms a very "L-like" shape (low fill ratio within its bounding rect),
  // try to shift the boundary so the sparse tail moves into the next group.
  // This keeps port areas visually simpler while remaining Nova-legal.
  const fillRatio = (group: Required<PlacedCabinet>[]) => {
    if (!group.length) return 1;
    const b = boundsFor(group);
    const area = group.reduce((s, cab) => {
      const r = rectPxOf(cab);
      return s + (r.x1 - r.x0) * (r.y1 - r.y0);
    }, 0);
    return b.nova > 0 ? area / b.nova : 1;
  };

  const ensureCapacity = (group: Required<PlacedCabinet>[]) => boundsFor(group).nova <= maxPixelsPerPort;

  const RATIO_MIN = 0.75;
  for (let i = 0; i < groups.length; i++) {
    // If there's no "next" group, create one if we need to move items.
    if (fillRatio(groups[i]) >= RATIO_MIN) continue;
    if (groups[i].length <= 2) continue;

    let next = groups[i + 1] ?? [];
    // Move tail cabinets one-by-one until the ratio improves or we hit safety limits.
    let safety2 = 0;
    while (fillRatio(groups[i]) < RATIO_MIN && groups[i].length > 2 && safety2++ < 25) {
      const moved = groups[i][groups[i].length - 1];
      const candidatePrev = groups[i].slice(0, -1);
      const candidateNext = [moved, ...next];
      if (ensureCapacity(candidatePrev) && ensureCapacity(candidateNext)) {
        groups[i] = candidatePrev;
        next = candidateNext;
        if (groups[i + 1]) groups[i + 1] = next;
        else groups.splice(i + 1, 0, next);
      } else {
        break;
      }
    }
  }

  // If we extracted a right-edge strip, append it as its own final group(s).
  if (rightStripGroups && rightStripGroups.length) {
    for (const sg of rightStripGroups) groups.push(sg);
  }

  // 3) Rebalance to avoid orphan single-cabinet ports where possible.
  // Strategy: if a group has <2 cabinets, try to move the last cabinet from the previous group
  // into the start of this group, provided BOTH groups remain within Nova capacity.
  const MIN_GROUP = 2;
  let changed = true;
  let safety = 0;
  while (changed && safety++ < 50) {
    changed = false;
    for (let i = 1; i < groups.length; i++) {
      const g = groups[i];
      const prev = groups[i - 1];
      if (g.length >= MIN_GROUP) continue;
      if (prev.length <= MIN_GROUP) continue;

      // Try shifting one cabinet from end of prev into start of g
      const candidate = prev[prev.length - 1];
      const newPrev = prev.slice(0, -1);
      const newG = [candidate, ...g];

      const prevB = boundsFor(newPrev);
      const gB = boundsFor(newG);

      if (prevB.nova <= maxPixelsPerPort && gB.nova <= maxPixelsPerPort) {
        groups[i - 1] = newPrev;
        groups[i] = newG;
        changed = true;
      }

      // If we fixed this group to >= MIN_GROUP, great. If not, we will loop again,
      // but we still keep the rule of only pulling from prev.
    }
  }

  // 4) Apply portIndex back onto original cabinets
  let portIndex = 1;
  for (const g of groups) {
    for (const cab of g) cab.portIndex = portIndex;
    portIndex++;
  }

  return cabsOrdered;
}

// Kept for reference/testing (old behaviour): sum of cabinet pixels.
export function assignPortsSum(
  cabsOrdered: Required<PlacedCabinet>[],
  cabinetPixels: (w: number, h: number) => number,
  maxPixelsPerPort: number
) {
  let portIndex = 1;
  let used = 0;
  for (const cab of cabsOrdered) {
    const px = cabinetPixels(cab.width_mm, cab.height_mm);
    if (used + px > maxPixelsPerPort && used > 0) {
      portIndex++;
      used = 0;
    }
    cab.portIndex = portIndex;
    used += px;
  }
  return cabsOrdered;
}
