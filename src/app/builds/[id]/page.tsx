import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BuilderSkeleton } from "@/components/build/builder-skeleton";
import { BuildActions } from "@/components/build/build-actions";
import { BuildPartsTable } from "@/components/build/parts-table";
import { AiPanel, CompatReport, MemoryPanel, MissingParts, PciePanel, PowerPanel, SummaryPanel } from "@/components/build/report";
import { StatusBadge } from "@/components/ui";
import { buildToMarkdown } from "@/lib/build-export";
import { fmtDateTime } from "@/lib/format";
import { USE_CASE_LABELS } from "@/lib/server/build-labels";
import { getBuildView } from "@/lib/server/builds";
import { getOwnerHash } from "@/lib/server/owner";

type Params = Promise<{ id: string }>;

export const metadata: Metadata = { title: "Build" };

async function BuildDetail({ params }: { params: Params }) {
  const { id } = await params;
  const build = await getBuildView(id, await getOwnerHash());
  if (!build) notFound();
  const ev = build.evaluation;
  const names = Object.fromEntries(build.items.map((i) => [i.id, `${i.quantity > 1 ? `${i.quantity}× ` : ""}${i.product.name}`]));
  const showAi = build.aiMode || ev.summary.gpuCount > 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="text-xs text-muted mb-1.5">
            <Link href="/builds" className="hover:text-fg">Builds</Link> · {USE_CASE_LABELS[build.useCase]}
            {build.featured && " · Featured"}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight">{build.name}</h1>
            <StatusBadge status={ev.status} />
          </div>
          {build.description && <p className="mt-2 max-w-3xl text-sm text-muted leading-relaxed">{build.description}</p>}
          <p className="mt-2 text-xs text-faint">
            Updated {fmtDateTime(build.updatedAt)} · Evaluated at {build.inputVoltage} V input · {build.visibility === "PUBLIC" ? "Public" : "Unlisted"}
          </p>
        </div>
        <BuildActions
          buildId={build.id}
          isOwner={build.isOwner}
          text={buildToMarkdown(build)}
          fileName={`${build.name.replace(/[^\w.-]+/g, "-").replace(/^-+|-+$/g, "").toLowerCase() || "build"}.md`}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-6">
          {build.items.length ? (
            <BuildPartsTable items={build.items} itemStatus={ev.itemStatus} hideEmpty />
          ) : (
            <p className="card p-6 text-sm text-muted">This build has no parts yet.</p>
          )}
          <CompatReport evaluation={ev} names={names} />
          {showAi && <AiPanel evaluation={ev} />}
          <PciePanel evaluation={ev} />
          <MemoryPanel evaluation={ev} />
          <PowerPanel evaluation={ev} inputVoltage={build.inputVoltage} />
        </div>
        <aside className="space-y-4 xl:sticky xl:top-20 self-start">
          <SummaryPanel evaluation={ev} totals={build.totals} />
          <MissingParts evaluation={ev} />
        </aside>
      </div>
    </div>
  );
}

export default function BuildPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<BuilderSkeleton />}>
      <BuildDetail params={params} />
    </Suspense>
  );
}
