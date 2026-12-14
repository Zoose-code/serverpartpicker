import type { Prisma } from "@/generated/prisma/client";
import { fromDbCategory } from "@/lib/domain/categories";
import type { CategoryKey } from "@/lib/domain/enums";
import type { AnyProduct, PriceInfo } from "@/lib/domain/product";
import { SPEC_SCHEMAS } from "@/lib/domain/specs";

/** Prisma include used wherever a full product is needed. */
export const productInclude = {
  manufacturer: true,
  offers: { include: { retailer: true }, orderBy: { priceUsd: "asc" } },
} satisfies Prisma.ProductInclude;

export type ProductRow = Prisma.ProductGetPayload<{ include: typeof productInclude }>;

export interface SourceLink {
  label: string;
  url: string;
}

export interface ProductDetail {
  product: AnyProduct;
  notes: string | null;
  sources: SourceLink[];
  offers: Array<PriceInfo & { lastCheckedAt: string; source: string }>;
}

function priceOf(row: ProductRow): PriceInfo | null {
  const o = row.offers[0];
  if (!o) return null;
  return {
    amountUsd: Number(o.priceUsd),
    isSample: o.isSample || o.retailer.isSample,
    retailer: o.retailer.name,
    availability: o.availability,
    url: o.url,
  };
}

/**
 * Convert a database row into the engine/UI product shape. Specs are validated
 * against the category schema; a row that fails validation is reported and
 * skipped rather than passed to the compatibility engine with wrong types.
 */
export function toProduct(row: ProductRow): AnyProduct | null {
  const category = fromDbCategory(row.category) as CategoryKey;
  const parsed = SPEC_SCHEMAS[category].safeParse(row.specs);
  if (!parsed.success) {
    console.error(`[catalog] Product ${row.slug} has invalid ${category} specs and was skipped:`, parsed.error.issues.slice(0, 3));
    return null;
  }
  return {
    id: row.id,
    slug: row.slug,
    category,
    subtype: row.subtype,
    manufacturer: row.manufacturer.name,
    manufacturerSlug: row.manufacturer.slug,
    model: row.model,
    partNumber: row.partNumber,
    series: row.series,
    name: `${row.manufacturer.name} ${row.model}`,
    specs: parsed.data,
    price: priceOf(row),
    msrpUsd: row.msrpUsd === null ? null : Number(row.msrpUsd),
    msrpNote: row.msrpNote,
    releaseDate: row.releaseDate ? row.releaseDate.toISOString().slice(0, 10) : null,
    specStatus: row.specStatus,
    imageUrl: row.imageUrl,
  } as AnyProduct;
}

export function toProductDetail(row: ProductRow): ProductDetail | null {
  const product = toProduct(row);
  if (!product) return null;
  const sources = Array.isArray(row.specSources)
    ? (row.specSources as unknown[]).filter(
        (s): s is SourceLink => typeof s === "object" && s !== null && "url" in s && "label" in s,
      )
    : [];
  return {
    product,
    notes: row.notes,
    sources,
    offers: row.offers.map((o) => ({
      amountUsd: Number(o.priceUsd),
      isSample: o.isSample || o.retailer.isSample,
      retailer: o.retailer.name,
      availability: o.availability,
      url: o.url,
      lastCheckedAt: o.lastCheckedAt.toISOString(),
      source: o.source,
    })),
  };
}
