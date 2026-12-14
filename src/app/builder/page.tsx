import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { BuilderClient } from "@/components/build/builder-client";
import { BuilderSkeleton } from "@/components/build/builder-skeleton";
import { prisma } from "@/lib/server/db";
import { getActiveBuildId, getOwnerHash } from "@/lib/server/owner";

export const metadata: Metadata = { title: "Server builder" };

async function BuilderEntry() {
  const [activeId, owner] = await Promise.all([getActiveBuildId(), getOwnerHash()]);
  if (activeId && owner) {
    const row = await prisma.build.findUnique({ where: { id: activeId }, select: { ownerTokenHash: true } });
    if (row?.ownerTokenHash === owner) redirect(`/builder/${activeId}`);
  }
  return <BuilderClient initialBuild={null} />;
}

export default function BuilderPage() {
  return (
    <Suspense fallback={<BuilderSkeleton />}>
      <BuilderEntry />
    </Suspense>
  );
}
