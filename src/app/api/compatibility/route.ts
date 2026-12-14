import { NextResponse } from "next/server";
import { evaluateBuild } from "@/lib/compat";
import { prisma } from "@/lib/server/db";
import { ApiError, handle, readJson } from "@/lib/server/errors";
import { productInclude, toProduct } from "@/lib/server/mappers";
import { evaluateSchema } from "@/lib/server/schemas";

/**
 * POST /api/compatibility { inputVoltage?, items: [{ productId (id or slug), quantity }] }
 * Stateless evaluation: nothing is saved.
 */
export async function POST(req: Request) {
  return handle(async () => {
    const body = await readJson(req, evaluateSchema);
    const refs = body.items.map((i) => i.productId);
    const rows = await prisma.product.findMany({
      where: { OR: [{ id: { in: refs } }, { slug: { in: refs } }] },
      include: productInclude,
    });
    const items = body.items.map((it, n) => {
      const row = rows.find((r) => r.id === it.productId || r.slug === it.productId);
      const product = row ? toProduct(row) : null;
      if (!product) throw new ApiError(404, `Unknown product "${it.productId}"`);
      return { itemId: `item-${n + 1}`, product, quantity: it.quantity };
    });
    const evaluation = evaluateBuild({ inputVoltage: body.inputVoltage, items });
    return NextResponse.json({ items: items.map((i) => ({ itemId: i.itemId, slug: i.product.slug, name: i.product.name, quantity: i.quantity })), evaluation });
  });
}
