import { cacheLife, cacheTag } from "next/cache";
import { fromDbCategory, CATEGORY_BY_KEY } from "@/lib/domain/categories";
import { CATALOG_TAG } from "./catalog";
import { prisma } from "./db";

/** All product routes, for prerendering product pages. */
export async function getAllProductRoutes(): Promise<Array<{ category: string; slug: string }>> {
  "use cache";
  cacheTag(CATALOG_TAG);
  cacheLife("hours");
  const rows = await prisma.product.findMany({ select: { slug: true, category: true } });
  return rows.map((r) => ({ category: CATEGORY_BY_KEY[fromDbCategory(r.category)].slug, slug: r.slug }));
}
