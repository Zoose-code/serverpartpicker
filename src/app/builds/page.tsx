import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BuildCard } from "@/components/build/build-card";
import { EmptyState, PageHeader, Skeleton } from "@/components/ui";
import { listCommunityBuilds, listOwnedBuilds } from "@/lib/server/builds";
import { getFeaturedBuildSummaries } from "@/lib/server/featured";
import { getOwnerHash } from "@/lib/server/owner";

export const metadata: Metadata = { title: "Saved builds" };

const Grid = ({ children }: { children: React.ReactNode }) => <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{children}</div>;
const GridSkeleton = () => (
  <Grid>
    {[0, 1, 2].map((i) => (
      <Skeleton key={i} className="h-44" />
    ))}
  </Grid>
);

async function MyBuilds() {
  const builds = await listOwnedBuilds(await getOwnerHash());
  if (!builds.length) {
    return (
      <EmptyState title="No saved builds in this browser" action={<Link href="/builder" className="btn btn-primary">Start a build</Link>}>
        Builds are saved automatically as you edit them. They are tied to this browser through a private cookie — share a build’s link to open it
        elsewhere, and clone it there to edit.
      </EmptyState>
    );
  }
  return (
    <Grid>
      {builds.map((b) => (
        <BuildCard key={b.id} build={b} href={`/builder/${b.id}`} />
      ))}
    </Grid>
  );
}

async function Featured() {
  const builds = await getFeaturedBuildSummaries();
  return (
    <Grid>
      {builds.map((b) => (
        <BuildCard key={b.id} build={b} />
      ))}
    </Grid>
  );
}

async function Community() {
  const builds = await listCommunityBuilds(await getOwnerHash());
  if (!builds.length) return <p className="text-sm text-muted">No public builds yet. Use “Publish” in the builder to list one here.</p>;
  return (
    <Grid>
      {builds.map((b) => (
        <BuildCard key={b.id} build={b} />
      ))}
    </Grid>
  );
}

export default function BuildsPage() {
  return (
    <div className="space-y-10">
      <PageHeader title="Builds" subtitle="Your saved configurations, featured reference builds and builds others have published.">
        <Link href="/builder" className="btn btn-primary">New build</Link>
      </PageHeader>
      <section>
        <h2 className="text-[15px] font-semibold mb-3">Your builds</h2>
        <Suspense fallback={<GridSkeleton />}>
          <MyBuilds />
        </Suspense>
      </section>
      <section>
        <h2 className="text-[15px] font-semibold mb-3">Featured</h2>
        <Suspense fallback={<GridSkeleton />}>
          <Featured />
        </Suspense>
      </section>
      <section>
        <h2 className="text-[15px] font-semibold mb-3">Community</h2>
        <Suspense fallback={<GridSkeleton />}>
          <Community />
        </Suspense>
      </section>
    </div>
  );
}
