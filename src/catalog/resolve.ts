import type { ProductCatalog, Family, Cabinet, PitchVariant } from "./types";

export type Selection = {
  familyId: string;
  pitch: number;
};

export function resolveSelection(
  catalog: ProductCatalog,
  sel: Selection
): { family: Family; variant: PitchVariant } {
  const family = catalog.families.find(f => f.id === sel.familyId) ?? catalog.families[0];
  if (!family) throw new Error("Catalog has no families.");
  // pitch variants are stored per-cabinet; take union for family (assuming same pitches available)
  const allVariants: PitchVariant[] = [];
  for (const c of family.cabinets) for (const v of c.variants) allVariants.push(v);
  const unique = Array.from(new Map(allVariants.map(v => [v.pitch_mm, v])).values()).sort((a,b)=>a.pitch_mm-b.pitch_mm);
  const variant = unique.find(v => v.pitch_mm === sel.pitch) ?? unique[0];
  if (!variant) throw new Error(`Family '${family.name}' has no variants.`);
  return { family, variant };
}
