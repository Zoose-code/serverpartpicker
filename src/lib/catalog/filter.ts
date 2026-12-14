import type { CategoryKey } from "@/lib/domain/enums";
import type { AnyProduct } from "@/lib/domain/product";
import { columnsFor, facetsFor, type FacetValue } from "./columns";
import { buildSearchText } from "./search-text";

/**
 * Listing query shared by the parts database pages, the part picker and
 * GET /api/products. URL format:
 *   q=<text>  sort=<price|name|release|<column key>>  dir=<asc|desc>  page=<n>
 *   f.<facet>=<value> (repeatable)   min.<facet>=<n>   max.<facet>=<n>
 */
export interface ListQuery {
  q: string;
  sort: string;
  dir: "asc" | "desc";
  page: number;
  pageSize: number;
  filters: Record<string, string[]>;
  ranges: Record<string, { min?: number; max?: number }>;
  compatibleOnly: boolean;
}

export interface FacetSummary {
  key: string;
  label: string;
  kind: "enum" | "range";
  unit?: string;
  options?: Array<{ value: string; count: number; selected: boolean }>;
  range?: { min: number; max: number; selMin?: number; selMax?: number };
}

export interface ListResult {
  items: AnyProduct[];
  total: number;
  page: number;
  pageCount: number;
  facets: FacetSummary[];
}

type ParamSource = URLSearchParams | Record<string, string | string[] | undefined>;

function entries(src: ParamSource): Array<[string, string]> {
  if (src instanceof URLSearchParams) return [...src.entries()];
  const out: Array<[string, string]> = [];
  for (const [k, v] of Object.entries(src)) {
    if (v === undefined) continue;
    for (const x of Array.isArray(v) ? v : [v]) out.push([k, x]);
  }
  return out;
}

export function parseListQuery(src: ParamSource, defaults: Partial<ListQuery> = {}): ListQuery {
  const q: ListQuery = {
    q: "",
    sort: "name",
    dir: "asc",
    page: 1,
    pageSize: 50,
    filters: {},
    ranges: {},
    compatibleOnly: false,
    ...defaults,
  };
  for (const [k, raw] of entries(src)) {
    const v = raw.trim();
    if (k === "q") q.q = v.slice(0, 120);
    else if (k === "sort" && /^[a-z0-9_-]{1,32}$/i.test(v)) q.sort = v;
    else if (k === "dir") q.dir = v === "desc" ? "desc" : "asc";
    else if (k === "page") q.page = Math.max(1, Math.min(1000, Number.parseInt(v, 10) || 1));
    else if (k === "compatible") q.compatibleOnly = v === "1" || v === "true";
    else if (k.startsWith("f.") && v) (q.filters[k.slice(2)] ??= []).push(v.slice(0, 80));
    else if ((k.startsWith("min.") || k.startsWith("max.")) && v !== "") {
      const n = Number(v);
      if (!Number.isFinite(n)) continue;
      const key = k.slice(4);
      (q.ranges[key] ??= {})[k.startsWith("min.") ? "min" : "max"] = n;
    }
  }
  return q;
}

/** Serialise a query back to URL params (used for links that change one aspect). */
export function toSearchParams(q: Partial<ListQuery>): URLSearchParams {
  const sp = new URLSearchParams();
  if (q.q) sp.set("q", q.q);
  if (q.sort && q.sort !== "name") sp.set("sort", q.sort);
  if (q.dir && q.dir !== "asc") sp.set("dir", q.dir);
  if (q.page && q.page > 1) sp.set("page", String(q.page));
  if (q.compatibleOnly) sp.set("compatible", "1");
  for (const [k, vals] of Object.entries(q.filters ?? {})) for (const v of vals) sp.append(`f.${k}`, v);
  for (const [k, r] of Object.entries(q.ranges ?? {})) {
    if (r.min !== undefined) sp.set(`min.${k}`, String(r.min));
    if (r.max !== undefined) sp.set(`max.${k}`, String(r.max));
  }
  return sp;
}

const asList = (v: FacetValue): string[] =>
  v === null || v === undefined ? [] : Array.isArray(v) ? v : [String(v)];

export function matchesText(p: AnyProduct, query: string): boolean {
  const tokens = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!tokens.length) return true;
  const hay = buildSearchText({ ...p, manufacturerName: p.manufacturer });
  return tokens.every((t) => hay.includes(t));
}

export function sortProducts(list: AnyProduct[], category: CategoryKey, sort: string, dir: "asc" | "desc"): AnyProduct[] {
  const col = columnsFor(category).find((c) => c.key === sort);
  const key = (p: AnyProduct): number | string | null => {
    if (sort === "price") return p.price?.amountUsd ?? null;
    if (sort === "release") return p.releaseDate;
    if (sort === "name") return p.name.toLowerCase();
    if (col?.sort) return col.sort(p);
    if (col) return col.value(p);
    return p.name.toLowerCase();
  };
  const sign = dir === "desc" ? -1 : 1;
  return [...list].sort((a, b) => {
    const ka = key(a);
    const kb = key(b);
    // Unknown values always sort last.
    if (ka === null && kb === null) return a.name.localeCompare(b.name);
    if (ka === null) return 1;
    if (kb === null) return -1;
    if (typeof ka === "number" && typeof kb === "number") return (ka - kb) * sign || a.name.localeCompare(b.name);
    return String(ka).localeCompare(String(kb), "en", { numeric: true }) * sign || a.name.localeCompare(b.name);
  });
}

/**
 * Applies text search, facet filters, sorting and pagination. Facet option
 * counts are computed for each facet with every *other* facet's filter
 * applied, so selecting an option never hides its siblings.
 */
export function applyListQuery(
  products: AnyProduct[],
  category: CategoryKey,
  query: ListQuery,
  extraFilter?: (p: AnyProduct) => boolean,
): ListResult {
  const facets = facetsFor(category);
  const base = products.filter((p) => matchesText(p, query.q) && (!extraFilter || extraFilter(p)));

  const passes = (p: AnyProduct, skipKey?: string) =>
    facets.every((f) => {
      if (f.key === skipKey) return true;
      if (f.kind === "enum") {
        const sel = query.filters[f.key];
        if (!sel?.length) return true;
        const vals = asList(f.get(p));
        return sel.some((s) => vals.includes(s));
      }
      const r = query.ranges[f.key];
      if (!r) return true;
      const v = f.get(p);
      if (typeof v !== "number") return false;
      return (r.min === undefined || v >= r.min) && (r.max === undefined || v <= r.max);
    });

  const filtered = base.filter((p) => passes(p));
  const summaries: FacetSummary[] = facets.map((f) => {
    const pool = base.filter((p) => passes(p, f.key));
    if (f.kind === "enum") {
      const counts = new Map<string, number>();
      for (const p of pool) for (const v of new Set(asList(f.get(p)))) counts.set(v, (counts.get(v) ?? 0) + 1);
      for (const v of query.filters[f.key] ?? []) if (!counts.has(v)) counts.set(v, 0);
      const options = [...counts.entries()]
        .sort((a, b) => a[0].localeCompare(b[0], "en", { numeric: true }))
        .map(([value, count]) => ({ value, count, selected: query.filters[f.key]?.includes(value) ?? false }));
      return { key: f.key, label: f.label, kind: f.kind, options };
    }
    const nums = base.map((p) => f.get(p)).filter((v): v is number => typeof v === "number");
    const r = query.ranges[f.key];
    return {
      key: f.key,
      label: f.label,
      kind: f.kind,
      unit: f.unit,
      range: nums.length ? { min: Math.min(...nums), max: Math.max(...nums), selMin: r?.min, selMax: r?.max } : undefined,
    };
  });

  const sorted = sortProducts(filtered, category, query.sort, query.dir);
  const pageCount = Math.max(1, Math.ceil(sorted.length / query.pageSize));
  const page = Math.min(query.page, pageCount);
  return {
    items: sorted.slice((page - 1) * query.pageSize, page * query.pageSize),
    total: sorted.length,
    page,
    pageCount,
    facets: summaries,
  };
}
