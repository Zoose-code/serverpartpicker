import { NextResponse } from "next/server";
import { createBuild, listOwnedBuilds } from "@/lib/server/builds";
import { handle, readJson } from "@/lib/server/errors";
import { ensureOwnerHash, getOwnerHash, setActiveBuildId } from "@/lib/server/owner";
import { createBuildSchema } from "@/lib/server/schemas";

/** GET /api/builds — builds created by this browser. */
export async function GET() {
  return handle(async () => NextResponse.json({ builds: await listOwnedBuilds(await getOwnerHash()) }));
}

/** POST /api/builds — create a build (optionally with items) and make it the active build. */
export async function POST(req: Request) {
  return handle(async () => {
    const body = await readJson(req, createBuildSchema);
    const owner = await ensureOwnerHash();
    const build = await createBuild(owner, body);
    await setActiveBuildId(build.id);
    return NextResponse.json({ build }, { status: 201 });
  });
}
