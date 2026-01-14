export type Controller = {
  name: string;
  ports: number;
  maxPixels: number; // total pixel capacity
};

// Full controller list (manual override options)
export const CONTROLLERS: Controller[] = [
  { name: "MCTRL300", ports: 2, maxPixels: 650000 }, // override only
  { name: "MCTRL700", ports: 6, maxPixels: 2304000 },
  { name: "MCTRL R5", ports: 8, maxPixels: 4147200 },
  { name: "MCTRL 4K", ports: 16, maxPixels: 8294400 },
];

// Recommended controllers (rack-build friendly baseline)
const RECOMMENDED_CONTROLLERS = CONTROLLERS.filter((c) => c.name !== "MCTRL300");

export type RecommendationReason = {
  portsOk: boolean;
  pixelsOk: boolean;
};

export function recommendController(
  portsRequired: number,
  totalPixels: number
): (Controller & { reason: RecommendationReason }) | null {
  const candidates = RECOMMENDED_CONTROLLERS
    .filter((c) => c.ports >= portsRequired)
    .filter((c) => c.maxPixels >= totalPixels)
    .sort((a, b) => a.ports - b.ports || a.maxPixels - b.maxPixels);

  const best = candidates[0];
  if (!best) return null;

  return {
    ...best,
    reason: { portsOk: best.ports >= portsRequired, pixelsOk: best.maxPixels >= totalPixels },
  };
}
