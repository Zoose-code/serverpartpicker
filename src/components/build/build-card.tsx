import Link from "next/link";
import type { BuildSummaryView } from "@/lib/server/builds";
import { USE_CASE_LABELS } from "@/lib/server/build-labels";
import { fmtGB, fmtNum, fmtTB, fmtUsd, plural } from "@/lib/format";
import { SampleBadge, StatusBadge } from "@/components/ui";

export function BuildCard({ build, href }: { build: BuildSummaryView; href?: string }) {
  const h = build.highlights;
  return (
    <Link href={href ?? `/builds/${build.id}`} className="card group flex flex-col p-4 transition-colors hover:border-line-strong hover:bg-raised">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[11px] text-faint">{USE_CASE_LABELS[build.useCase]}{build.featured ? " · Featured" : ""}</div>
          <h3 className="mt-0.5 font-medium leading-snug group-hover:text-accent">{build.name}</h3>
        </div>
        <StatusBadge status={build.status} />
      </div>
      {build.description && <p className="mt-2 text-[13px] text-muted line-clamp-2">{build.description}</p>}
      <dl className="mt-3 grid grid-cols-3 gap-2 text-xs">
        <div>
          <dt className="text-faint">CPU</dt>
          <dd className="truncate">{h.cpu ?? "—"}</dd>
        </div>
        <div>
          <dt className="text-faint">Memory</dt>
          <dd className="num">{h.memoryGB ? fmtGB(h.memoryGB) : "—"}</dd>
        </div>
        <div>
          <dt className="text-faint">{h.gpus ? "GPU memory" : "Storage"}</dt>
          <dd className="num">{h.gpus ? `${h.gpus}× · ${fmtNum(h.vramGB)} GB` : h.storageTB ? fmtTB(h.storageTB) : "—"}</dd>
        </div>
      </dl>
      <div className="mt-auto pt-3 flex items-center justify-between text-xs text-muted">
        <span className="num">
          {build.counts.fail > 0 && <span className="text-bad">{plural(build.counts.fail, "issue")} · </span>}
          {build.counts.warn > 0 && <span className="text-warn">{plural(build.counts.warn, "warning")} · </span>}
          {plural(build.itemCount, "part")}
        </span>
        <span className="flex items-center gap-1.5 num text-fg">
          {fmtUsd(build.totals.priceUsd)}
          {build.totals.sampleOnly && <SampleBadge />}
        </span>
      </div>
    </Link>
  );
}
