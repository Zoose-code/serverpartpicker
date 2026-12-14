import { NextResponse, type NextRequest } from "next/server";
import { CATEGORY_BY_KEY } from "@/lib/domain/categories";
import { searchCatalog } from "@/lib/server/catalog";
import { handle } from "@/lib/server/errors";

/** GET /api/search?q= — cross-category product search (trigram index). */
export async function GET(req: NextRequest) {
  return handle(async () => {
    const q = (req.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 120);
    const results = q.length < 2 ? [] : await searchCatalog(q, 12);
    return NextResponse.json({
      results: results.map((p) => ({
        id: p.id,
        slug: p.slug,
        name: p.name,
        category: p.category,
        categoryLabel: CATEGORY_BY_KEY[p.category].singular,
        href: `/parts/${CATEGORY_BY_KEY[p.category].slug}/${p.slug}`,
        price: p.price,
      })),
    });
  });
}
