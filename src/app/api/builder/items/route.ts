import { NextResponse } from "next/server";
import { addItem, createBuild, getBuildView } from "@/lib/server/builds";
import { handle, readJson } from "@/lib/server/errors";
import { ensureOwnerHash, getActiveBuildId, setActiveBuildId } from "@/lib/server/owner";
import { addItemSchema } from "@/lib/server/schemas";

/**
 * POST /api/builder/items { productId } — add a part to the browser's active
 * build, creating one if there is none (or the active one is not editable).
 * Used by "Add to build" buttons outside the builder.
 */
export async function POST(req: Request) {
  return handle(async () => {
    const { productId, quantity } = await readJson(req, addItemSchema);
    const owner = await ensureOwnerHash();
    const activeId = await getActiveBuildId();
    const active = activeId ? await getBuildView(activeId, owner) : null;
    const build = active?.isOwner
      ? await addItem(active.id, owner, productId, quantity)
      : await createBuild(owner, { items: [{ productId, quantity }] });
    await setActiveBuildId(build.id);
    return NextResponse.json({ build });
  });
}
