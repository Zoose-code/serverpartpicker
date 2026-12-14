import { cacheLife, cacheTag } from "next/cache";
import { CATEGORIES, toDbCategory } from "@/lib/domain/categories";
import type { CategoryKey } from "@/lib/domain/enums";
import type { AnyProduct } from "@/lib/domain/product";
import { prisma } from "./db";
import { productInclude, toProduct, toProductDetail, type ProductDetail } from "./mappers";

/** Cache tag for everything derived from the product catalogue. Revalidated by the admin import API and the price sync. */
export const CATALOG_TAG = "catalog";

export async function getCategoryProducts(category: CategoryKey): Promise<AnyProduct[]> {
  "use cache";
  cacheTag(CATALOG_TAG, `catalog:${category}`);
  cacheLife("hours");
  const rows = await prisma.product.findMany({
    where: { category: toDbCategory(category) },
    include: productInclude,
    orderBy: [{ manufacturer: { name: "asc" } }, { model: "asc" }],
  });
  return rows.map(toProduct).filter((p): p is AnyProduct => p !== null);
}

export async function getProductDetail(slug: string): Promise<ProductDetail | null> {
  "use cache";
  cacheTag(CATALOG_TAG, `product:${slug}`);
  cacheLife("hours");
  const row = await prisma.product.findUnique({ where: { slug }, include: productInclude });
  return row ? toProductDetail(row) : null;
}

export async function getProductsBySlugs(slugs: string[]): Promise<AnyProduct[]> {
  "use cache";
  cacheTag(CATALOG_TAG);
  cacheLife("hours");
  if (!slugs.length) return [];
  const rows = await prisma.product.findMany({ where: { slug: { in: slugs } }, include: productInclude });
  const bySlug = new Map(rows.map((r) => [r.slug, toProduct(r)]));
  return slugs.map((s) => bySlug.get(s)).filter((p): p is AnyProduct => !!p);
}

export interface CatalogStats {
  counts: Record<CategoryKey, number>;
  total: number;
  manufacturers: number;
  crossChecked: number;
  incomplete: number;
  liveOffers: number;
  sampleOffers: number;
}

export async function getCatalogStats(): Promise<CatalogStats> {
  "use cache";
  cacheTag(CATALOG_TAG);
  cacheLife("hours");
  const [byCategory, manufacturers, byStatus, offers] = await Promise.all([
    prisma.product.groupBy({ by: ["category"], _count: { _all: true } }),
    prisma.manufacturer.count({ where: { products: { some: {} } } }),
    prisma.product.groupBy({ by: ["specStatus"], _count: { _all: true } }),
    prisma.offer.groupBy({ by: ["isSample"], _count: { _all: true } }),
  ]);
  const counts = Object.fromEntries(CATEGORIES.map((c) => [c.key, 0])) as Record<CategoryKey, number>;
  for (const row of byCategory) counts[row.category.toLowerCase() as CategoryKey] = row._count._all;
  const status = (s: string) => byStatus.find((b) => b.specStatus === s)?._count._all ?? 0;
  return {
    counts,
    total: Object.values(counts).reduce((a, b) => a + b, 0),
    manufacturers,
    crossChecked: status("CROSS_CHECKED"),
    incomplete: status("INCOMPLETE"),
    liveOffers: offers.find((o) => !o.isSample)?._count._all ?? 0,
    sampleOffers: offers.find((o) => o.isSample)?._count._all ?? 0,
  };
}

/**
 * Cross-category search using the pg_trgm index on searchText (ILIKE on every
 * token). Returns at most `limit` products.
 */
export async function searchCatalog(query: string, limit = 40): Promise<AnyProduct[]> {
  "use cache";
  cacheTag(CATALOG_TAG);
  cacheLife("hours");
  const tokens = query.toLowerCase().split(/\s+/).filter((t) => t.length > 0).slice(0, 8);
  if (!tokens.length) return [];
  const rows = await prisma.product.findMany({
    where: { AND: tokens.map((t) => ({ searchText: { contains: t } })) },
    include: productInclude,
    orderBy: [{ category: "asc" }, { model: "asc" }],
    take: limit,
  });
  return rows.map(toProduct).filter((p): p is AnyProduct => p !== null);
}

export async function getManufacturers() {
  "use cache";
  cacheTag(CATALOG_TAG);
  cacheLife("hours");
  return prisma.manufacturer.findMany({
    orderBy: { name: "asc" },
    select: { slug: true, name: true, website: true, _count: { select: { products: true } } },
  });
}
