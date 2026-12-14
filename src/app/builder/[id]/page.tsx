import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { BuilderClient } from "@/components/build/builder-client";
import { BuilderSkeleton } from "@/components/build/builder-skeleton";
import { getBuildView } from "@/lib/server/builds";
import { getOwnerHash } from "@/lib/server/owner";

export const metadata: Metadata = { title: "Server builder" };

async function EditableBuild({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const build = await getBuildView(id, await getOwnerHash());
  if (!build) notFound();
  // Only the creating browser may edit; everyone else gets the read-only page with a clone button.
  if (!build.isOwner) redirect(`/builds/${id}`);
  return <BuilderClient key={build.id} initialBuild={build} />;
}

export default function BuilderBuildPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<BuilderSkeleton />}>
      <EditableBuild params={params} />
    </Suspense>
  );
}
