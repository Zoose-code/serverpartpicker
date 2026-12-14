import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/server/admin";
import { CATALOG_TAG } from "@/lib/server/catalog";
import { handle } from "@/lib/server/errors";

/** POST /api/admin/revalidate — expire cached catalogue data immediately (after imports or price syncs). */
export async function POST(req: Request) {
  return handle(async () => {
    requireAdmin(req);
    revalidateTag(CATALOG_TAG, { expire: 0 });
    return NextResponse.json({ revalidated: CATALOG_TAG });
  });
}
