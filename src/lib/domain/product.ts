import type { CategoryKey } from "./enums";
import type { SpecsByCategory } from "./specs";

export type SpecStatus = "CROSS_CHECKED" | "COMPILED" | "INCOMPLETE";

export interface PriceInfo {
  amountUsd: number;
  isSample: boolean;
  retailer: string;
  availability: string;
  url: string | null;
}

/** Plain, serialisable product shape shared by the engine, API and UI. */
export interface ProductOf<C extends CategoryKey = CategoryKey> {
  id: string;
  slug: string;
  category: C;
  subtype: string;
  manufacturer: string;
  manufacturerSlug: string;
  model: string;
  partNumber: string | null;
  series: string | null;
  /** "Manufacturer Model" display name. */
  name: string;
  specs: SpecsByCategory[C];
  price: PriceInfo | null;
  msrpUsd: number | null;
  msrpNote: string | null;
  releaseDate: string | null;
  specStatus: SpecStatus;
  imageUrl: string | null;
}

export type AnyProduct = { [C in CategoryKey]: ProductOf<C> }[CategoryKey];

export function isCategory<C extends CategoryKey>(p: AnyProduct, c: C): p is Extract<AnyProduct, { category: C }> {
  return p.category === c;
}
