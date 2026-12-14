import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { BuildCard } from "@/components/build/build-card";
import { ProductGlyph } from "@/components/product-glyph";
import { SeverityIcon, Skeleton, StatusBadge } from "@/components/ui";
import { RULES } from "@/lib/compat";
import { RULE_GROUP_LABELS, type RuleGroup } from "@/lib/compat/types";
import { CATEGORIES } from "@/lib/domain/categories";
import { fmtNum } from "@/lib/format";
import { getCatalogStats } from "@/lib/server/catalog";
import { getFeaturedBuildSummaries, getFeaturedBuildView } from "@/lib/server/featured";

const GROUP_EXAMPLES: Record<RuleGroup, string> = {
  platform: "Socket, CPU family and BIOS/revision support, 1P-only SKUs, dual-socket pairing, NUMA",
  memory: "RDIMM vs LRDIMM vs UDIMM, ECC, channels and DPC, speed derating, capacity",
  expansion: "Slot widths and spacing, lanes per CPU, disabled CPU2 slots, bifurcation",
  physical: "Board vs chassis, GPU length, cooler height and rack units",
  power: "Load vs capacity at your input voltage, redundancy, EPS/PCIe/12V-2x6 cables",
  storage: "Bays and backplanes, SATA/SAS/NVMe connectivity, expanders, M.2 lengths",
  cooling: "Cooler socket and TDP rating, passive GPU airflow, radiator mounts",
  network: "Host link vs port bandwidth, switch and transceiver matching",
  accelerators: "SXM/OAM modules, mixed GPUs, licensing, VRAM is never pooled",
};

async function StatsStrip() {
  const stats = await getCatalogStats();
  const items = [
    { label: "Products", value: fmtNum(stats.total) },
    { label: "Manufacturers", value: fmtNum(stats.manufacturers) },
    { label: "Compatibility rules", value: String(RULES.length) },
    { label: "Cross-checked specs", value: fmtNum(stats.crossChecked) },
  ];
  return (
    <dl className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-line card">
      {items.map((i) => (
        <div key={i.label} className="px-4 py-3">
          <dt className="label">{i.label}</dt>
          <dd className="mt-1 text-xl font-semibold num">{i.value}</dd>
        </div>
      ))}
    </dl>
  );
}

async function CategoryGrid() {
  const stats = await getCatalogStats();
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
      {CATEGORIES.map((c) => (
        <Link key={c.key} href={`/parts/${c.slug}`} className="card group flex items-center gap-3 p-3 transition-colors hover:border-line-strong hover:bg-raised">
          <ProductGlyph category={c.key} className="size-9 shrink-0 group-hover:text-accent transition-colors" />
          <div className="min-w-0">
            <div className="text-[13px] font-medium truncate">{c.label}</div>
            <div className="text-xs text-faint num">{stats.counts[c.key]} products</div>
          </div>
        </Link>
      ))}
    </div>
  );
}

async function Featured() {
  const builds = await getFeaturedBuildSummaries();
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {builds.map((b) => (
        <BuildCard key={b.id} build={b} />
      ))}
    </div>
  );
}

async function HeroCheck() {
  const build = await getFeaturedBuildView("ai-2p-epyc");
  if (!build) return null;
  const ev = build.evaluation;
  // Real engine output for this build: its warnings/failures first, then a few passed checks and notes.
  const shown = [
    ...ev.results.filter((r) => r.severity !== "pass").slice(0, 2),
    ...ev.results.filter((r) => r.severity === "pass" && ["memory.population", "expansion.slots", "power.capacity"].includes(r.ruleId)).slice(0, 3),
  ];
  const note = ev.notes.find((n) => n.ruleId.startsWith("accelerators"));
  return (
    <Link href={`/builds/${build.id}`} className="card block p-4 transition-colors hover:border-line-strong">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="label">Live example · engine output</div>
          <div className="mt-1 font-medium truncate">{build.name}</div>
        </div>
        <StatusBadge status={ev.status} />
      </div>
      <ul className="mt-3 space-y-2 text-[13px]">
        {shown.map((r, i) => (
          <li key={i} className="flex gap-2">
            <SeverityIcon severity={r.severity} className="size-4 mt-0.5" />
            <span>
              <span className="font-medium">{r.title}.</span> <span className="text-muted line-clamp-2">{r.message}</span>
            </span>
          </li>
        ))}
        {note && (
          <li className="flex gap-2">
            <SeverityIcon severity="note" className="size-4 mt-0.5" />
            <span>
              <span className="font-medium">{note.title}.</span> <span className="text-muted line-clamp-2">{note.message}</span>
            </span>
          </li>
        )}
      </ul>
      <div className="mt-3 text-xs text-accent flex items-center gap-1">
        Open the full report ({ev.counts.pass} passed, {ev.counts.warn} warnings, {ev.counts.fail} incompatible) <ArrowRight className="size-3" />
      </div>
    </Link>
  );
}

export default function HomePage() {
  const groups = [...new Set(RULES.map((r) => r.group))];
  return (
    <div className="space-y-14">
      <section className="grid items-center gap-8 pt-2 lg:grid-cols-[1.1fr_1fr]">
        <div>
          <h1 className="text-3xl sm:text-[40px] font-semibold tracking-tight leading-[1.1]">
            Configure servers that work <span className="text-accent">the first time.</span>
          </h1>
          <p className="mt-4 max-w-xl text-[15px] text-muted leading-relaxed">
            Plan rackmount servers, workstations, homelab machines and AI nodes. Every part you add is checked against sockets and BIOS
            support, registered vs. unbuffered memory, DIMM population, PCIe lanes and slot spacing, power at your facility voltage, cooling and
            chassis fit — with an explanation for every result.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/builder" className="btn btn-primary h-10 px-4">
              Open the builder <ArrowRight className="size-4" />
            </Link>
            <Link href="/parts" className="btn h-10 px-4">Browse parts</Link>
            <Link href="/builds/demo-common-mistakes" className="btn btn-ghost h-10 px-4">See what it catches</Link>
          </div>
        </div>
        <Suspense fallback={<Skeleton className="h-56 w-full" />}>
          <HeroCheck />
        </Suspense>
      </section>

      <Suspense fallback={<Skeleton className="h-20 w-full" />}>
        <StatsStrip />
      </Suspense>

      <section>
        <div className="flex items-end justify-between mb-4">
          <h2 className="text-lg font-semibold tracking-tight">Featured builds</h2>
          <Link href="/builds" className="text-[13px] link">All builds</Link>
        </div>
        <Suspense fallback={<div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-48" />)}</div>}>
          <Featured />
        </Suspense>
      </section>

      <section>
        <div className="flex items-end justify-between mb-4">
          <h2 className="text-lg font-semibold tracking-tight">Component databases</h2>
          <Link href="/parts" className="text-[13px] link">All categories</Link>
        </div>
        <Suspense fallback={<Skeleton className="h-36 w-full" />}>
          <CategoryGrid />
        </Suspense>
      </section>

      <section>
        <div className="flex items-end justify-between mb-4">
          <h2 className="text-lg font-semibold tracking-tight">What the compatibility engine checks</h2>
          <Link href="/docs#rules" className="text-[13px] link">Rule reference</Link>
        </div>
        <div className="grid gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
          {groups.map((g) => (
            <div key={g} className="bg-surface p-4">
              <div className="flex items-center justify-between">
                <h3 className="text-[13px] font-medium">{RULE_GROUP_LABELS[g]}</h3>
                <span className="text-[11px] text-faint num">{RULES.filter((r) => r.group === g).length} rules</span>
              </div>
              <p className="mt-1.5 text-[13px] text-muted leading-relaxed">{GROUP_EXAMPLES[g]}</p>
            </div>
          ))}
        </div>
        <p className="mt-4 text-[13px] text-muted max-w-3xl">
          Results are <span className="text-ok">compatible</span>, <span className="text-warn">warning</span> or{" "}
          <span className="text-bad">incompatible</span>. When a specification is not published, the engine warns instead of assuming — and prices
          marked <span className="text-info">Sample</span> are illustrative, not live quotes.
        </p>
      </section>
    </div>
  );
}
