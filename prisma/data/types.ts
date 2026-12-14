import type { CategoryKey } from "../../src/lib/domain/enums";
import type { SpecsByCategory } from "../../src/lib/domain/specs";

export interface Source {
  label: string;
  url: string;
}

export type SeedAvailability = "IN_STOCK" | "LIMITED" | "BACKORDER" | "OUT_OF_STOCK" | "DISCONTINUED" | "UNKNOWN";

export interface SeedProduct<C extends CategoryKey = CategoryKey> {
  slug: string;
  category: C;
  subtype: string;
  /** Manufacturer slug (see manufacturers.ts). */
  manufacturer: string;
  model: string;
  partNumber?: string | null;
  series?: string | null;
  /** ISO date or YYYY-MM. */
  releaseDate?: string | null;
  /** Manufacturer list price where one was published (e.g. AMD/Intel 1ku pricing, NVIDIA MSRP). */
  msrpUsd?: number | null;
  msrpNote?: string | null;
  specs: SpecsByCategory[C];
  specStatus: "CROSS_CHECKED" | "COMPILED" | "INCOMPLETE";
  sources?: Source[];
  notes?: string | null;
  /**
   * Illustrative price used to demonstrate the pricing UI. Always stored with
   * isSample = true and shown as "sample" — never presented as a live price.
   */
  sample: { priceUsd: number; availability?: SeedAvailability } | null;
}

export type SeedInput<C extends CategoryKey> = Omit<SeedProduct<C>, "category">;

export function products<C extends CategoryKey>(category: C, list: SeedInput<C>[]): SeedProduct<C>[] {
  return list.map((p) => ({ ...p, category }));
}
