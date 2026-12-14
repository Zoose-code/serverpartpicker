import { NextResponse } from "next/server";
import { cloneBuild } from "@/lib/server/builds";
import { handle } from "@/lib/server/errors";
import { ensureOwnerHash, setActiveBuildId } from "@/lib/server/owner";

/** POST /api/builds/:id/clone — copy any build into a new one owned by this browser. */
export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const { id } = await ctx.params;
    const build = await cloneBuild(id, await ensureOwnerHash());
    await setActiveBuildId(build.id);
    return NextResponse.json({ build }, { status: 201 });
  });
}
