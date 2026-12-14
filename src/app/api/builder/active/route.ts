import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/server/db";
import { handle, readJson } from "@/lib/server/errors";
import { getOwnerHash, setActiveBuildId } from "@/lib/server/owner";

/** PUT /api/builder/active { buildId } — remember which owned build is open in the builder. */
export async function PUT(req: Request) {
  return handle(async () => {
    const { buildId } = await readJson(req, z.object({ buildId: z.string().min(4).max(40) }));
    const owner = await getOwnerHash();
    const row = await prisma.build.findUnique({ where: { id: buildId }, select: { ownerTokenHash: true } });
    const owned = !!owner && row?.ownerTokenHash === owner;
    if (owned) await setActiveBuildId(buildId);
    return NextResponse.json({ active: owned ? buildId : null });
  });
}
