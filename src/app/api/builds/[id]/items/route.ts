import { NextResponse } from "next/server";
import { addItem } from "@/lib/server/builds";
import { handle, readJson } from "@/lib/server/errors";
import { getOwnerHash } from "@/lib/server/owner";
import { addItemSchema } from "@/lib/server/schemas";

/** POST /api/builds/:id/items { productId, quantity? } — adds (or increments) a part. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const { id } = await ctx.params;
    const { productId, quantity } = await readJson(req, addItemSchema);
    return NextResponse.json({ build: await addItem(id, await getOwnerHash(), productId, quantity) });
  });
}
