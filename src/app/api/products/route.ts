import { NextResponse, type NextRequest } from "next/server";
import { evaluateCandidates } from "@/lib/compat";
import { applyListQuery, parseListQuery } from "@/lib/catalog/filter";
import { CATEGORY_BY_KEY, CATEGORY_BY_SLUG } from "@/lib/domain/categories";
import { CATEGORY_KEYS, type CategoryKey } from "@/lib/domain/enums";
import { getBuildView } from "@/lib/server/builds";
import { getCategoryProducts } from "@/lib/server/catalog";
import { ApiError, handle } from "@/lib/server/errors";
import { getOwnerHash } from "@/lib/server/owner";

/**
 * GET /api/products?category=cpu&q=&sort=&dir=&page=&f.<facet>=&min.<facet>=&max.<facet>=
 * Optional: buildId=<id> adds a compatibility verdict for each product as if it
 * were added to that build (or swapped for line item replaceItemId=<itemId>);
 * compatible=1 then hides incompatible products.
 */
export async function GET(req: NextRequest) {
  return handle(async () => {
    const sp = req.nextUrl.searchParams;
    const raw = sp.get("category") ?? "";
    const category = ((CATEGORY_KEYS as readonly string[]).includes(raw) ? raw : CATEGORY_BY_SLUG[raw]?.key) as CategoryKey | undefined;
    if (!category) throw new ApiError(400, `category must be one of ${CATEGORY_KEYS.join(", ")}`);
    const query = parseListQuery(sp, { pageSize: Math.min(100, Math.max(1, Number(sp.get("pageSize")) || 50)) });
    const products = await getCategoryProducts(category);

    const buildId = sp.get("buildId");
    let verdicts: ReturnType<typeof evaluateCandidates> | null = null;
    if (buildId) {
      const build = await getBuildView(buildId, await getOwnerHash());
      if (!build) throw new ApiError(404, "Build not found");
      verdicts = evaluateCandidates(
        { inputVoltage: build.inputVoltage, items: build.items.map((i) => ({ itemId: i.id, product: i.product, quantity: i.quantity })) },
        products,
        { replaceItemId: sp.get("replaceItemId") ?? undefined },
      );
    }
    const result = applyListQuery(
      products,
      category,
      query,
      verdicts && query.compatibleOnly ? (p) => verdicts!.get(p.id)?.status !== "incompatible" : undefined,
    );
    return NextResponse.json({
      category,
      label: CATEGORY_BY_KEY[category].label,
      ...result,
      verdicts: verdicts ? Object.fromEntries(result.items.map((p) => [p.id, verdicts!.get(p.id)])) : null,
    });
  });
}
