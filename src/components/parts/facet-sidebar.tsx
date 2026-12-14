"use client";

import clsx from "clsx";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import type { FacetSummary, ListQuery } from "@/lib/catalog/filter";
import { toSearchParams } from "@/lib/catalog/filter";

/** Facet filters for a parts list; every change navigates to the new URL so filtered views are shareable. */
export function FacetSidebar({ basePath, query, facets }: { basePath: string; query: ListQuery; facets: FacetSummary[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const go = (next: Partial<ListQuery>) => {
    const sp = toSearchParams({ ...query, ...next, page: 1 });
    start(() => router.push(`${basePath}${sp.size ? `?${sp}` : ""}`, { scroll: false }));
  };
  const toggle = (key: string, value: string) => {
    const cur = query.filters[key] ?? [];
    const nextVals = cur.includes(value) ? cur.filter((v) => v !== value) : [...cur, value];
    const filters = { ...query.filters, [key]: nextVals };
    if (!nextVals.length) delete filters[key];
    go({ filters });
  };
  const setRange = (key: string, bound: "min" | "max", raw: string) => {
    const n = raw === "" ? undefined : Number(raw);
    const r = { ...(query.ranges[key] ?? {}), [bound]: Number.isFinite(n) ? n : undefined };
    const ranges = { ...query.ranges, [key]: r };
    if (r.min === undefined && r.max === undefined) delete ranges[key];
    go({ ranges });
  };
  const active = Object.values(query.filters).reduce((n, v) => n + v.length, 0) + Object.keys(query.ranges).length;

  return (
    <aside className={clsx("space-y-5 transition-opacity", pending && "opacity-60")} aria-label="Filters" aria-busy={pending}>
      <div className="flex items-center justify-between">
        <span className="label">Filters</span>
        {active > 0 && (
          <button type="button" className="text-xs link" onClick={() => go({ filters: {}, ranges: {} })}>
            Clear ({active})
          </button>
        )}
      </div>
      {facets.map((f) =>
        f.kind === "enum" ? (
          (f.options?.length ?? 0) > 0 && (
            <fieldset key={f.key}>
              <legend className="mb-1.5 text-[13px] font-medium">{f.label}</legend>
              <div className="space-y-1 max-h-56 overflow-y-auto pr-1">
                {f.options!.map((o) => (
                  <label key={o.value} className={clsx("flex items-center gap-2 text-[13px] cursor-pointer", o.count === 0 && !o.selected && "opacity-45")}>
                    <input type="checkbox" className="accent-[var(--accent)]" checked={o.selected} onChange={() => toggle(f.key, o.value)} />
                    <span className="flex-1 truncate text-muted">{o.value}</span>
                    <span className="text-[11px] text-faint num">{o.count}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          )
        ) : (
          f.range && (
            <fieldset key={f.key}>
              <legend className="mb-1.5 text-[13px] font-medium">
                {f.label} {f.unit && <span className="text-faint font-normal">({f.unit})</span>}
              </legend>
              <div className="flex items-center gap-2">
                <input
                  key={`min-${f.range.selMin ?? ""}`}
                  className="input h-8 num"
                  type="number"
                  placeholder={String(f.range.min)}
                  defaultValue={f.range.selMin ?? ""}
                  aria-label={`Minimum ${f.label}`}
                  onBlur={(e) => e.target.value !== String(f.range!.selMin ?? "") && setRange(f.key, "min", e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
                />
                <span className="text-faint">–</span>
                <input
                  key={`max-${f.range.selMax ?? ""}`}
                  className="input h-8 num"
                  type="number"
                  placeholder={String(f.range.max)}
                  defaultValue={f.range.selMax ?? ""}
                  aria-label={`Maximum ${f.label}`}
                  onBlur={(e) => e.target.value !== String(f.range!.selMax ?? "") && setRange(f.key, "max", e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
                />
              </div>
            </fieldset>
          )
        ),
      )}
    </aside>
  );
}

/** Search box + sort selector for a parts list. */
export function ListToolbar({ basePath, query, sortOptions }: { basePath: string; query: ListQuery; sortOptions: Array<{ key: string; label: string }> }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const go = (next: Partial<ListQuery>) => {
    const sp = toSearchParams({ ...query, ...next, page: 1 });
    start(() => router.push(`${basePath}${sp.size ? `?${sp}` : ""}`, { scroll: false }));
  };
  return (
    <div className={clsx("flex flex-wrap items-center gap-2", pending && "opacity-70")}>
      <form
        className="flex-1 min-w-[220px]"
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          go({ q: String(new FormData(e.currentTarget).get("q") ?? "").trim() });
        }}
      >
        <input name="q" key={query.q} className="input" defaultValue={query.q} placeholder="Filter by name, part number or spec — press Enter" aria-label="Search in this category" />
      </form>
      <label className="flex items-center gap-2 text-[13px] text-muted">
        Sort
        <select className="select h-[2.125rem] w-auto" value={query.sort} onChange={(e) => go({ sort: e.target.value })} aria-label="Sort by">
          {sortOptions.map((o) => (
            <option key={o.key} value={o.key}>{o.label}</option>
          ))}
        </select>
      </label>
      <button type="button" className="btn btn-icon" onClick={() => go({ dir: query.dir === "asc" ? "desc" : "asc" })} aria-label={`Sort ${query.dir === "asc" ? "descending" : "ascending"}`} title="Toggle sort direction">
        {query.dir === "asc" ? "↑" : "↓"}
      </button>
    </div>
  );
}
