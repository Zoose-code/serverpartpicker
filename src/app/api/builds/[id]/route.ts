import { NextResponse } from "next/server";
import { deleteBuild, getBuildView, updateBuild } from "@/lib/server/builds";
import { ApiError, handle, readJson } from "@/lib/server/errors";
import { getActiveBuildId, getOwnerHash, setActiveBuildId } from "@/lib/server/owner";
import { patchBuildSchema } from "@/lib/server/schemas";

type Ctx = { params: Promise<{ id: string }> };

/** GET /api/builds/:id — the build, its items and a full compatibility evaluation. */
export async function GET(_req: Request, ctx: Ctx) {
  return handle(async () => {
    const { id } = await ctx.params;
    const build = await getBuildView(id, await getOwnerHash());
    if (!build) throw new ApiError(404, "Build not found");
    return NextResponse.json({ build });
  });
}

export async function PATCH(req: Request, ctx: Ctx) {
  return handle(async () => {
    const { id } = await ctx.params;
    const patch = await readJson(req, patchBuildSchema);
    return NextResponse.json({ build: await updateBuild(id, await getOwnerHash(), patch) });
  });
}

export async function DELETE(_req: Request, ctx: Ctx) {
  return handle(async () => {
    const { id } = await ctx.params;
    await deleteBuild(id, await getOwnerHash());
    if ((await getActiveBuildId()) === id) await setActiveBuildId(null);
    return new NextResponse(null, { status: 204 });
  });
}
