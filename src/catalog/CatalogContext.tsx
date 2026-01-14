import React, { createContext, useContext, useMemo } from "react";
import type { ProductCatalog } from "./types";
import { loadCatalog } from "./loadCatalog";

type CatalogContextValue = { catalog: ProductCatalog };
const CatalogContext = createContext<CatalogContextValue | null>(null);

export function CatalogProvider({ children }: { children: React.ReactNode }) {
  const catalog = useMemo(() => loadCatalog(), []);
  return <CatalogContext.Provider value={{ catalog }}>{children}</CatalogContext.Provider>;
}

export function useCatalog() {
  const ctx = useContext(CatalogContext);
  if (!ctx) throw new Error("useCatalog must be used within <CatalogProvider />");
  return ctx;
}
