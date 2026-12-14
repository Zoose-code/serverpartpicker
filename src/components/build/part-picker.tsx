"use client";

import { ArrowUpDown, ChevronLeft, ChevronRight, LoaderCircle, Search, SlidersHorizontal, X } from "lucide-react";
import clsx from "clsx";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { columnsFor } from "@/lib/catalog/columns";
import type { FacetSummary } from "@/lib/catalog/filter";
import type { CompatStatus, Severity } from "@/lib/compat/types";
import { CATEGORY_BY_KEY } from "@/lib/domain/categories";
import type { CategoryKey } from "@/lib/domain/enums";
import type { AnyProduct } from "@/lib/domain/product";
import { GlyphFrame } from "@/components/product-glyph";
import { PriceTag, SeverityIcon, StatusBadge } from "@/components/ui";

interface Verdict {
  status: CompatStatus;
  issues: Array<{ severity: Severity; title: string; message: string }>;
}
interface ListResponse {
  items: AnyProduct[];
  total: number;
  page: number;
  pageCount: number;
  facets: FacetSummary[];
  verdicts: Record<string, Verdict | undefined> | null;
}

interface Props {
  category: CategoryKey;
  buildId: string | null;
  /** When replacing a line item, verdicts evaluate the swap rather than an addition. */
  replaceItemId?: string;
  title: string;
  /** Builds without parts yet have nothing to check against. */
  hasParts: boolean;
  busy: boolean;
  onPick: (product: AnyProduct) => void;
  onClose: () => void;
}

/**
 * Modal part chooser. Lists products from /api/products with search, facet
 * filters and sorting; when a build exists every row shows the verdict the
 * compatibility engine gives for adding that product to the current build.
 */
export function PartPicker({ category, buildId, replaceItemId, title, hasParts, busy, onPick, onClose }: Props) {
  const meta = CATEGORY_BY_KEY[category];
  const columns = useMemo(() => columnsFor(category), [category]);
  const [q, setQ] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [filters, setFilters] = useState<Record<string, string[]>>({});
  const [compatibleOnly, setCompatibleOnly] = useState(true);
  const [sort, setSort] = useState<{ key: string; dir: "asc" | "desc" }>({ key: "name", dir: "asc" });
  const [page, setPage] = useState(1);
  const [data, setData] = useState<ListResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [showFilters, setShowFilters] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(q), 200);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    const sp = new URLSearchParams({ category, sort: sort.key, dir: sort.dir, page: String(page), pageSize: "40" });
    if (debouncedQ) sp.set("q", debouncedQ);
    if (buildId && hasParts) {
      sp.set("buildId", buildId);
      if (replaceItemId) sp.set("replaceItemId", replaceItemId);
      if (compatibleOnly) sp.set("compatible", "1");
    }
    for (const [k, vals] of Object.entries(filters)) for (const v of vals) sp.append(`f.${k}`, v);
    const ctrl = new AbortController();
    setLoading(true);
    fetch(`/api/products?${sp}`, { signal: ctrl.signal })
      .then(async (r) => {
        if (!r.ok) throw new Error((await r.json().catch(() => null))?.error?.message ?? `HTTP ${r.status}`);
        return r.json() as Promise<ListResponse>;
      })
      .then((d) => {
        setData(d);
        setError(null);
        setLoading(false);
      })
      .catch((e: Error) => {
        if (e.name === "AbortError") return;
        setError(e.message);
        setLoading(false);
      });
    return () => ctrl.abort();
  }, [category, buildId, replaceItemId, hasParts, debouncedQ, filters, compatibleOnly, sort, page]);

  // Focus search on open, close on Escape, keep focus inside the dialog.
  useEffect(() => {
    searchRef.current?.focus();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "Tab" && dialogRef.current) {
        const f = dialogRef.current.querySelectorAll<HTMLElement>("button:not([disabled]), input, select, a[href]");
        if (!f.length) return;
        const first = f[0];
        const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const toggleFilter = useCallback((key: string, value: string) => {
    setPage(1);
    setFilters((f) => {
      const cur = f[key] ?? [];
      const next = cur.includes(value) ? cur.filter((v) => v !== value) : [...cur, value];
      const out = { ...f, [key]: next };
      if (!next.length) delete out[key];
      return out;
    });
  }, []);

  const sortBy = (key: string) => {
    setPage(1);
    setSort((s) => ({ key, dir: s.key === key && s.dir === "asc" ? "desc" : "asc" }));
  };

  const activeFilterCount = Object.values(filters).reduce((n, v) => n + v.length, 0);
  const showVerdicts = !!data?.verdicts;

  return (
    <div className="fixed inset-0 z-50 flex items-stretch justify-center bg-black/55 p-0 sm:p-6 fade-in" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="picker-title" className="panel flex w-full max-w-6xl flex-col overflow-hidden shadow-[var(--shadow)] sm:rounded-lg">
        <div className="flex items-center gap-3 border-b border-line px-4 py-3">
          <h2 id="picker-title" className="font-semibold">{title}</h2>
          <span className="text-xs text-muted num">{data ? `${data.total} ${data.total === 1 ? "product" : "products"}` : ""}</span>
          <button type="button" className="btn btn-ghost btn-icon ml-auto" onClick={onClose} aria-label="Close">
            <X className="size-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-2.5">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-faint" />
            <input
              ref={searchRef}
              className="input pl-8"
              placeholder={`Search ${meta.label.toLowerCase()}…`}
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              aria-label={`Search ${meta.label}`}
            />
          </div>
          <button type="button" className={clsx("btn lg:hidden", activeFilterCount && "border-accent text-accent")} onClick={() => setShowFilters((s) => !s)} aria-expanded={showFilters}>
            <SlidersHorizontal className="size-3.5" /> Filters{activeFilterCount ? ` (${activeFilterCount})` : ""}
          </button>
          {buildId && hasParts && (
            <label className="flex items-center gap-2 text-[13px] text-muted select-none cursor-pointer">
              <input
                type="checkbox"
                className="accent-[var(--accent)] size-4"
                checked={compatibleOnly}
                onChange={(e) => {
                  setCompatibleOnly(e.target.checked);
                  setPage(1);
                }}
              />
              Hide incompatible
            </label>
          )}
        </div>

        <div className="flex min-h-0 flex-1">
          <aside className={clsx("w-60 shrink-0 overflow-y-auto border-r border-line p-4 space-y-5", showFilters ? "block absolute inset-y-0 left-0 z-10 bg-panel lg:static" : "hidden lg:block")} aria-label="Filters">
            {activeFilterCount > 0 && (
              <button type="button" className="btn btn-sm btn-ghost -ml-2" onClick={() => setFilters({})}>
                Clear all filters
              </button>
            )}
            {data?.facets
              .filter((f) => f.kind === "enum" && (f.options?.length ?? 0) > 1)
              .map((f) => (
                <fieldset key={f.key}>
                  <legend className="label mb-1.5">{f.label}</legend>
                  <div className="space-y-1">
                    {f.options!.map((o) => (
                      <label key={o.value} className={clsx("flex items-center gap-2 text-[13px] cursor-pointer", o.count === 0 && !o.selected && "opacity-50")}>
                        <input type="checkbox" className="accent-[var(--accent)]" checked={o.selected} onChange={() => toggleFilter(f.key, o.value)} />
                        <span className="flex-1 truncate">{o.value}</span>
                        <span className="text-[11px] text-faint num">{o.count}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              ))}
          </aside>

          <div className="min-w-0 flex-1 overflow-auto relative">
            {loading && (
              <div className="absolute right-3 top-3 z-10 text-muted" aria-live="polite">
                <LoaderCircle className="size-4 animate-spin" aria-label="Loading" />
              </div>
            )}
            {error && <p className="m-4 rounded-md bg-bad-soft px-3 py-2 text-sm text-bad">Could not load products: {error}</p>}
            {!hasParts && buildId === null && (
              <p className="mx-4 mt-3 text-xs text-muted">Compatibility verdicts appear once the build has its first part.</p>
            )}
            {data && data.items.length === 0 && !loading && (
              <div className="p-8 text-center text-sm text-muted">
                No matching products{compatibleOnly && showVerdicts ? " that are compatible with this build" : ""}.
                {compatibleOnly && showVerdicts && (
                  <button type="button" className="btn btn-sm ml-2" onClick={() => setCompatibleOnly(false)}>
                    Show incompatible too
                  </button>
                )}
              </div>
            )}
            {data && data.items.length > 0 && (
              <table className="tbl">
                <thead>
                  <tr>
                    <th>
                      <button type="button" className="inline-flex items-center gap-1 hover:text-fg" onClick={() => sortBy("name")}>
                        Name <ArrowUpDown className="size-3" />
                      </button>
                    </th>
                    {columns.slice(0, 4).map((c) => (
                      <th key={c.key} className={clsx("hidden md:table-cell", c.align === "right" && "text-right")}>
                        <button type="button" className="inline-flex items-center gap-1 hover:text-fg" onClick={() => sortBy(c.key)} aria-label={`Sort by ${c.label}`}>
                          {c.label}
                          {sort.key === c.key && <span aria-hidden>{sort.dir === "asc" ? "↑" : "↓"}</span>}
                        </button>
                      </th>
                    ))}
                    {showVerdicts && <th>Fit</th>}
                    <th className="text-right">
                      <button type="button" className="inline-flex items-center gap-1 hover:text-fg" onClick={() => sortBy("price")}>
                        Price {sort.key === "price" && <span aria-hidden>{sort.dir === "asc" ? "↑" : "↓"}</span>}
                      </button>
                    </th>
                    <th className="w-px" />
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((p) => {
                    const v = data.verdicts?.[p.id];
                    const open = expanded === p.id;
                    return (
                      <tr key={p.id} className={clsx(v?.status === "incompatible" && "opacity-75")}>
                        <td className="min-w-[220px]">
                          <div className="flex items-center gap-3">
                            <GlyphFrame category={category} size="sm" imageUrl={p.imageUrl} alt={p.name} />
                            <div className="min-w-0">
                              <Link href={`/parts/${meta.slug}/${p.slug}`} target="_blank" className="font-medium hover:text-accent">
                                {p.name}
                              </Link>
                              <div className="text-[11px] text-faint">{p.partNumber ?? p.subtype}</div>
                              {v && v.issues.length > 0 && (
                                <button type="button" className="mt-1 text-left text-[11px] text-muted hover:text-fg" onClick={() => setExpanded(open ? null : p.id)} aria-expanded={open}>
                                  {open ? "Hide" : "Why?"} {v.issues.length} {v.issues.length === 1 ? "issue" : "issues"}
                                </button>
                              )}
                              {open && v && (
                                <ul className="mt-1.5 space-y-1.5 max-w-md">
                                  {v.issues.map((i, n) => (
                                    <li key={n} className="flex gap-1.5 text-xs">
                                      <SeverityIcon severity={i.severity} className="size-3.5 mt-0.5" />
                                      <span>
                                        <span className="font-medium">{i.title}.</span> <span className="text-muted">{i.message}</span>
                                      </span>
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </div>
                          </div>
                        </td>
                        {columns.slice(0, 4).map((c) => (
                          <td key={c.key} className={clsx("hidden md:table-cell text-muted whitespace-nowrap", c.align === "right" && "text-right num")}>
                            {c.value(p)}
                          </td>
                        ))}
                        {showVerdicts && <td>{v ? <StatusBadge status={v.status} label={v.status === "compatible" ? "Fits" : v.status === "warning" ? "Check" : "No"} /> : null}</td>}
                        <td className="text-right whitespace-nowrap">
                          <PriceTag price={p.price} />
                        </td>
                        <td>
                          <button type="button" className={clsx("btn btn-sm", v?.status === "incompatible" ? "" : "btn-primary")} disabled={busy} onClick={() => onPick(p)}>
                            {v?.status === "incompatible" ? "Add anyway" : "Add"}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {data && data.pageCount > 1 && (
          <div className="flex items-center justify-end gap-2 border-t border-line px-4 py-2 text-xs text-muted">
            <span className="num">
              Page {data.page} of {data.pageCount}
            </span>
            <button type="button" className="btn btn-sm btn-icon" disabled={data.page <= 1} onClick={() => setPage((p) => p - 1)} aria-label="Previous page">
              <ChevronLeft className="size-3.5" />
            </button>
            <button type="button" className="btn btn-sm btn-icon" disabled={data.page >= data.pageCount} onClick={() => setPage((p) => p + 1)} aria-label="Next page">
              <ChevronRight className="size-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
