export type PitchVariant = {
  pitch_mm: number;
  sku?: string;
  pixels_w?: number;
  pixels_h?: number;
};

export type Cabinet = {
  width_mm: number;
  height_mm: number;
  variants: PitchVariant[];
};

export type Family = {
  id: string;
  name: string;
  environment?: "indoor" | "outdoor";
  cabinets: Cabinet[];
};

export type ProductCatalog = {
  version?: string;
  families: Family[];
};
