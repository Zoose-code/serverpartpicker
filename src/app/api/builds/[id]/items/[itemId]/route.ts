import { NextResponse } from "next/server";
import { removeItem, replaceItem, setItemQuantity } from "@/lib/server/builds";
import { handle, readJson } from "@/lib/server/errors";
import { getOwnerHash } from "@/lib/server/owner";
import { patchItemSchema } from "@/lib/server/schemas";

type Ctx = { params: Promise<{ id: string; itemId: string }> };

/** PATCH { quantity } changes the quantity (0 removes); PATCH { productId } replaces the part. */
export async function PATCH(req: Request, ctx: Ctx) {
  return handle(async () => {
    const { id, itemId } = await ctx.params;
    const body = await readJson(req, patchItemSchema);
    const owner = await getOwnerHash();
    const build = "quantity" in body ? await setItemQuantity(id, owner, itemId, body.quantity) : await replaceItem(id, owner, itemId, body.productId);
    return NextResponse.json({ build });
  });
}

export async function DELETE(_req: Request, ctx: Ctx) {
  return handle(async () => {
    const { id, itemId } = await ctx.params;
    return NextResponse.json({ build: await removeItem(id, await getOwnerHash(), itemId) });
  });
}
