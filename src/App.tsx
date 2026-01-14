import React, { useCallback, useMemo, useState } from "react";
import { useCatalog } from "./catalog/CatalogContext";
import { resolveSelection, type Selection } from "./catalog/resolve";
import { ProductPanel } from "./components/ProductPanel";
import { WallPanel } from "./components/WallPanel";
import { AdvancedPanel } from "./components/AdvancedPanel";
import { PreviewPanel } from "./components/PreviewPanel";
import type { LayoutPlan, WallInput } from "./features/wall/types";
import { optimiseLayoutForTarget } from "./features/wall/optimise";
import { calcFromLayout } from "./features/wall/calc";

function layoutFromCounts(family: any, cabinetsWide: number, cabinetsHigh: number): LayoutPlan {
  // Simple manual layout: uses the largest cabinet in the family and repeats it.
  const largest = [...family.cabinets].sort(
    (a: any, b: any) => (b.width_mm * b.height_mm) - (a.width_mm * a.height_mm)
  )[0];

  const achievedWidthMm = largest.width_mm * cabinetsWide;
  const achievedHeightMm = largest.height_mm * cabinetsHigh;

  const cabinets: LayoutPlan["cabinets"] = [];
  for (let y = 0; y < cabinetsHigh; y++) {
    for (let x = 0; x < cabinetsWide; x++) {
      cabinets.push({
        x_mm: x * largest.width_mm,
        y_mm: y * largest.height_mm,
        width_mm: largest.width_mm,
        height_mm: largest.height_mm,
        rotated: false,
      });
    }
  }

  return {
    achievedWidthMm,
    achievedHeightMm,
    cabinets,
    totalCabinets: cabinets.length,
    overshootWidthMm: 0,
    overshootHeightMm: 0,
    rotatedCabinets: 0,
  };
}

export default function App() {
  const { catalog } = useCatalog();

  const firstFamily = catalog.families[0];
  const firstPitch =
    firstFamily?.cabinets?.[0]?.variants?.[0]?.pitch_mm ?? 1.9;

  const [selection, setSelection] = useState<Selection>({
    familyId: firstFamily?.id ?? "unknown",
    pitch: firstPitch,
  });

  const [wall, setWall] = useState<WallInput>({
    mode: "target",
    targetWidthMm: 3000,
    targetHeightMm: 2000,
    cabinetsWide: 3,
    cabinetsHigh: 2,
    allowRotation: false,
    maxPixelsPerPort: 650000,
    portsAvailable: 8,
  });

  const { family, variant } = useMemo(
    () => resolveSelection(catalog, selection),
    [catalog, selection]
  );

  const pxOf = useCallback(
    (cab: { width_mm: number; height_mm: number }) => {
      // Prefer explicit pixels in products.json for the selected pitch. Fall back to mm/pitch rounding if missing.
      const match = family.cabinets.find(
        (c) => c.width_mm === cab.width_mm && c.height_mm === cab.height_mm
      );
      const v = match?.variants.find((vv) => vv.pitch_mm === variant.pitch_mm);
      if (v?.pixels_w && v?.pixels_h) return { pxW: v.pixels_w, pxH: v.pixels_h };
      return {
        pxW: Math.round(cab.width_mm / variant.pitch_mm),
        pxH: Math.round(cab.height_mm / variant.pitch_mm),
      };
    },
    [family.cabinets, variant.pitch_mm]
  );

  const layout = useMemo(() => {
    if (wall.mode === "target") {
      return optimiseLayoutForTarget(
        family,
        wall.targetWidthMm,
        wall.targetHeightMm,
        wall.allowRotation
      );
    }
    return layoutFromCounts(
      family,
      Math.max(1, Math.floor(wall.cabinetsWide)),
      Math.max(1, Math.floor(wall.cabinetsHigh))
    );
  }, [
    family,
    wall.mode,
    wall.targetWidthMm,
    wall.targetHeightMm,
    wall.cabinetsWide,
    wall.cabinetsHigh,
    wall.allowRotation,
  ]);

  const result = useMemo(
    () => (layout ? calcFromLayout(layout, pxOf, wall.maxPixelsPerPort, wall.portsAvailable) : null),
    [layout, pxOf, wall.maxPixelsPerPort, wall.portsAvailable]
  );

  const subtitle = useMemo(() => {
    return [
      `${family.name}${family.environment ? ` • ${family.environment}` : ""}`,
      `${variant.pitch_mm}mm`,
      wall.mode === "target"
        ? `Target ${Math.round(wall.targetWidthMm)}×${Math.round(wall.targetHeightMm)}mm`
        : `Manual count ${Math.floor(wall.cabinetsWide)}×${Math.floor(wall.cabinetsHigh)}`,
      wall.allowRotation ? "Rotation allowed" : "Rotation off",
    ].join(" • ");
  }, [
    family.name,
    family.environment,
    variant.pitch_mm,
    wall.mode,
    wall.targetWidthMm,
    wall.targetHeightMm,
    wall.cabinetsWide,
    wall.cabinetsHigh,
    wall.allowRotation,
  ]);

  const exportPayload = useMemo(
    () => {
      if (!result) return null;
      return ({
      product: {
        familyId: family.id,
        familyName: family.name,
        environment: family.environment ?? null,
        pitch_mm: variant.pitch_mm,
      },
      wall,
      layout,
      wiring: {
        portsRequired: result.portsRequired,
        portsAvailable: result.portsAvailable,
        cabinets: result.cabinets,
      },
    });
    },
    [family.id, family.name, family.environment, variant.pitch_mm, wall, layout, result]
  );

  return (
    <div className="container">
      <div className="topbar">
        <div className="brand">
          <h1>Wall-EZ</h1>
          <div className="meta">Catalogue-driven LED wall builder</div>
        </div>
      </div>

      <div className="layout">
        <div className="left">
          <ProductPanel value={selection} onChange={setSelection} />
          <WallPanel value={wall} onChange={setWall} />
</div>

        <div className="right">
          {layout && result ? (
            <PreviewPanel
                        title={`${family.name} • ${variant.pitch_mm}mm`}
                        subtitle={subtitle}
                        layout={layout}
                        result={result}
                        targetWidthMm={wall.mode === "target" ? wall.targetWidthMm : undefined}
                        targetHeightMm={wall.mode === "target" ? wall.targetHeightMm : undefined}
                      />
          ) : (
            <div className="notice" style={{ marginTop: 12 }}>
              No feasible cabinet layout found for <strong>{family.name}</strong> at the current size. Try adjusting the target size, allowing rotation (Advanced), or switching cabinet count mode.
            </div>
          )}
        </div>
      </div>

      <AdvancedPanel
        wall={wall}
        onWallChange={setWall}
        exportPayload={exportPayload || {}}
        filenameBase={`wall-ez_${family.id}_${variant.pitch_mm}mm`}
      />
    </div>
  );
}
