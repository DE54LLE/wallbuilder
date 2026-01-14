import rawCatalog from "../data/products.json";
import type { ProductCatalog } from "./types";

function isNumber(v: unknown): v is number {
  return typeof v === "number" && !Number.isNaN(v);
}

export function loadCatalog(): ProductCatalog {
  const catalog = rawCatalog as ProductCatalog;
  if (!catalog?.families?.length) throw new Error("products.json: No families found.");

  for (const fam of catalog.families) {
    if (!fam.id || !fam.name) throw new Error("products.json: Family missing id/name.");
    if (!fam.cabinets?.length) throw new Error(`products.json: ${fam.name} has no cabinets.`);
    for (const cab of fam.cabinets) {
      if (!isNumber(cab.width_mm) || !isNumber(cab.height_mm)) {
        throw new Error(`products.json: ${fam.name} cabinet missing width_mm/height_mm.`);
      }
      if (!cab.variants?.length) throw new Error(`products.json: ${fam.name} ${cab.width_mm}x${cab.height_mm} has no variants.`);
      for (const v of cab.variants) if (!isNumber(v.pitch_mm)) throw new Error(`products.json: ${fam.name} variant missing pitch_mm.`);
    }
  }
  return catalog;
}
