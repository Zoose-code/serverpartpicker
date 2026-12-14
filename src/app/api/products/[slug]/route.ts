import { NextResponse } from "next/server";
import { getProductDetail } from "@/lib/server/catalog";
import { ApiError, handle } from "@/lib/server/errors";

export async function GET(_req: Request, ctx: { params: Promise<{ slug: string }> }) {
  return handle(async () => {
    const { slug } = await ctx.params;
    const detail = await getProductDetail(slug);
    if (!detail) throw new ApiError(404, "Product not found");
    return NextResponse.json(detail);
  });
}
