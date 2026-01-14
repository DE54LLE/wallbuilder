export type WallMode = "target" | "count";

export type WallInput = {
  mode: WallMode;

  // Target size mode (mm)
  targetWidthMm: number;
  targetHeightMm: number;

  // Count mode
  cabinetsWide: number;
  cabinetsHigh: number;

  // Extreme option: allow rotating cabinets 90°
  allowRotation: boolean;

  // Ports
  maxPixelsPerPort: number;
  portsAvailable: number;
};

export type CabinetPixels = { pxW: number; pxH: number };

export type PlacedCabinet = {
  x_mm: number;
  y_mm: number;
  width_mm: number;
  height_mm: number;
  rotated?: boolean;
  // derived
  order?: number;
  portIndex?: number;
};

export type LayoutPlan = {
  achievedWidthMm: number;
  achievedHeightMm: number;
  cabinets: PlacedCabinet[];
  totalCabinets: number;
  overshootWidthMm: number;
  overshootHeightMm: number;
  rotatedCabinets: number;
};

export type WallResult = {
  wallPxW: number;
  wallPxH: number;
  totalPixels: number;
  portsRequired: number;
  portsAvailable: number;
  cabinets: Required<PlacedCabinet>[];
  // Per-port cabinet order used for internal CAT6 jumper counting and visualisation
  wiringPaths?: Required<PlacedCabinet>[][];
};
