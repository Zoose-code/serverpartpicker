import type { AnyProduct } from "../../src/lib/domain/product";
import { ACCESSORIES } from "./accessories";
import { CHASSIS } from "./chassis";
import { COOLERS } from "./coolers";
import { CPUS } from "./cpus";
import { GPUS } from "./gpus";
import { MANUFACTURERS } from "./manufacturers";
import { MEMORY } from "./memory";
import { MOTHERBOARDS } from "./motherboards";
import { NETWORK } from "./network";
import { PSUS } from "./psus";
import { STORAGE } from "./storage";
import type { SeedProduct } from "./types";

export { MANUFACTURERS };

export const SEED_PRODUCTS: SeedProduct[] = [
  ...CPUS,
  ...MOTHERBOARDS,
  ...MEMORY,
  ...GPUS,
  ...STORAGE,
  ...PSUS,
  ...CHASSIS,
  ...COOLERS,
  ...NETWORK,
  ...ACCESSORIES,
];

const MANUFACTURER_NAMES = new Map<string, string>(MANUFACTURERS.map((m) => [m.slug, m.name]));

/**
 * Convert a seed record into the engine's product shape without a database.
 * Used by unit tests and offline tooling; the app reads products from Postgres.
 * The id is the slug so tests can reference products by slug.
 */
export function seedToProduct(p: SeedProduct): AnyProduct {
  const manufacturer = MANUFACTURER_NAMES.get(p.manufacturer);
  if (!manufacturer) throw new Error(`Unknown manufacturer slug "${p.manufacturer}" on ${p.slug}`);
  return {
    id: p.slug,
    slug: p.slug,
    category: p.category,
    subtype: p.subtype,
    manufacturer,
    manufacturerSlug: p.manufacturer,
    model: p.model,
    partNumber: p.partNumber ?? null,
    series: p.series ?? null,
    name: `${manufacturer} ${p.model}`,
    specs: p.specs,
    price: p.sample
      ? {
          amountUsd: p.sample.priceUsd,
          isSample: true,
          retailer: "Sample data (not live)",
          availability: p.sample.availability ?? "UNKNOWN",
          url: null,
        }
      : null,
    msrpUsd: p.msrpUsd ?? null,
    msrpNote: p.msrpNote ?? null,
    releaseDate: p.releaseDate ?? null,
    specStatus: p.specStatus,
    imageUrl: null,
  } as AnyProduct;
}

export function seedCatalog(): Map<string, AnyProduct> {
  return new Map(SEED_PRODUCTS.map((p) => [p.slug, seedToProduct(p)]));
}
