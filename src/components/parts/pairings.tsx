"use client";

import Link from "next/link";
import { useState } from "react";
import type { CompatStatus } from "@/lib/compat/types";
import type { PairingGroup } from "@/lib/server/pairings";
import { CATEGORY_BY_KEY } from "@/lib/domain/categories";
import { SeverityIcon, StatusBadge } from "@/components/ui";

const FILTERS: Array<[CompatStatus | "all", string]> = [
  ["all", "All"],
  ["compatible", "Compatible"],
  ["warning", "With warnings"],
  ["incompatible", "Incompatible"],
];

export function PairingsPanel({ groups, productName }: { groups: PairingGroup[]; productName: string }) {
  const [active, setActive] = useState(0);
  const [filter, setFilter] = useState<CompatStatus | "all">("all");
  const group = groups[active];
  if (!group) return null;
  const rows = group.rows.filter((r) => filter === "all" || r.status === filter);
  const count = (s: CompatStatus) => group.rows.filter((r) => r.status === s).length;
  return (
    <section className="card overflow-hidden" aria-labelledby="pairings-heading">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
        <h2 id="pairings-heading" className="font-semibold text-[14px]">Works with</h2>
        <div className="flex gap-1" role="tablist">
          {groups.map((g, i) => (
            <button key={g.category} type="button" role="tab" aria-selected={i === active} className={`btn btn-sm ${i === active ? "" : "btn-ghost"}`} onClick={() => setActive(i)}>
              {g.title}
            </button>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 px-4 py-2.5 border-b border-line text-xs">
        {FILTERS.map(([k, l]) => (
          <button key={k} type="button" className={`badge h-6 cursor-pointer ${filter === k ? "badge-accent" : ""}`} onClick={() => setFilter(k)} aria-pressed={filter === k}>
            {l}
            {k !== "all" && <span className="num opacity-70">{count(k)}</span>}
          </button>
        ))}
        <span className="ml-auto text-faint">Two-part check of {productName} with each {CATEGORY_BY_KEY[group.category].singular.toLowerCase()}</span>
      </div>
      <ul className="divide-y divide-line max-h-[420px] overflow-y-auto">
        {rows.length === 0 && <li className="px-4 py-4 text-sm text-muted">Nothing in this group.</li>}
        {rows.map((r) => (
          <li key={r.slug} className="px-4 py-2.5">
            <div className="flex items-center justify-between gap-3">
              <Link href={`/parts/${CATEGORY_BY_KEY[group.category].slug}/${r.slug}`} className="text-[13px] font-medium hover:text-accent truncate">{r.name}</Link>
              <StatusBadge status={r.status} />
            </div>
            {r.issues.length > 0 && (
              <ul className="mt-1 space-y-1">
                {r.issues.map((i, n) => (
                  <li key={n} className="flex gap-1.5 text-xs text-muted">
                    <SeverityIcon severity={i.severity} className="size-3.5 mt-px" />
                    <span>
                      <span className="text-fg">{i.title}:</span> {i.message}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
