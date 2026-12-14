import { X } from "lucide-react";
import clsx from "clsx";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AddToBuildButton } from "@/components/parts/add-to-build";
import { CompareAddSelect, CompareCategorySelect } from "@/components/parts/compare-picker";
import { GlyphFrame } from "@/components/product-glyph";
import { EmptyState, PageHeader, PriceTag, Skeleton, SpecStatusBadge } from "@/components/ui";
import { specSheet, type SpecRow } from "@/lib/catalog/spec-sheet";
import { CATEGORIES, CATEGORY_BY_KEY } from "@/lib/domain/categories";
import { getCategoryProducts, getProductsBySlugs } from "@/lib/server/catalog";

export const metadata: Metadata = { title: "Compare components" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

async function Comparison({ searchParams }: { searchParams: SearchParams }) {
  const raw = (await searchParams).ids;
  const slugs = [...new Set((Array.isArray(raw) ? raw.join(",") : raw ?? "").split(",").map((s) => s.trim()).filter(Boolean))].slice(0, 4);
  const found = await getProductsBySlugs(slugs);

  if (!found.length) {
    const starters = await Promise.all(
      CATEGORIES.map(async (c) => ({ key: c.key, label: c.label, first: (await getCategoryProducts(c.key)).slice(0, 2).map((p) => p.slug) })),
    );
    return (
      <EmptyState title="Nothing to compare yet" action={<CompareCategorySelect categories={starters} />}>
        Tick the compare box next to up to four products of the same category in the parts database, or start with a category below and add
        products from there.
      </EmptyState>
    );
  }

  const category = found[0].category;
  const products = found.filter((p) => p.category === category);
  const skipped = found.length - products.length;
  const meta = CATEGORY_BY_KEY[category];
  const sheets = products.map((p) => specSheet(p));
  const options = (await getCategoryProducts(category)).map((p) => ({ slug: p.slug, name: p.name }));
  const hrefWithout = (slug: string) => {
    const rest = products.filter((p) => p.slug !== slug).map((p) => p.slug);
    return rest.length ? `/compare?ids=${rest.map(encodeURIComponent).join(",")}` : "/compare";
  };

  // Align rows by section + key across products.
  const sectionTitles = [...new Set(sheets.flatMap((s) => s.map((x) => x.title)))];
  const rowsFor = (title: string) => {
    const keys: Array<{ key: string; label: string }> = [];
    for (const sheet of sheets) for (const r of sheet.find((s) => s.title === title)?.rows ?? []) if (!keys.some((k) => k.key === r.key)) keys.push({ key: r.key, label: r.label });
    return keys.map((k) => ({ ...k, cells: sheets.map((sheet) => sheet.find((s) => s.title === title)?.rows.find((r) => r.key === k.key) ?? null) }));
  };
  const bestIndex = (cells: Array<SpecRow | null>): Set<number> => {
    const better = cells.find((c) => c?.better)?.better;
    const nums = cells.map((c) => (typeof c?.num === "number" ? c.num : null));
    if (!better || nums.filter((n) => n !== null).length < 2) return new Set();
    const target = better === "higher" ? Math.max(...nums.filter((n): n is number => n !== null)) : Math.min(...nums.filter((n): n is number => n !== null));
    if (nums.every((n) => n === target || n === null)) return new Set();
    return new Set(nums.flatMap((n, i) => (n === target ? [i] : [])));
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-[13px] text-muted">
          Comparing {products.length} {meta.label.toLowerCase()} · rows that differ are highlighted; the best value is shown in green where “better” is well defined.
        </span>
        <div className="ml-auto">
          <CompareAddSelect current={products.map((p) => p.slug)} options={options} />
        </div>
      </div>
      {skipped > 0 && <p className="text-xs text-warn">{skipped} product(s) from a different category were left out — compare one category at a time.</p>}
      <div className="card overflow-x-auto">
        <table className="tbl table-fixed min-w-[720px]">
          <colgroup>
            <col className="w-[200px]" />
            {products.map((p) => (
              <col key={p.id} />
            ))}
          </colgroup>
          <thead>
            <tr>
              <th className="align-bottom">Product</th>
              {products.map((p) => (
                <th key={p.id} className="normal-case tracking-normal text-fg font-normal align-top">
                  <div className="flex items-start justify-between gap-2">
                    <GlyphFrame category={p.category} size="sm" imageUrl={p.imageUrl} alt={p.name} />
                    <Link href={hrefWithout(p.slug)} className="btn btn-ghost btn-sm btn-icon" aria-label={`Remove ${p.name} from comparison`}>
                      <X className="size-3.5" />
                    </Link>
                  </div>
                  <Link href={`/parts/${meta.slug}/${p.slug}`} className="mt-2 block text-[13px] font-medium whitespace-normal hover:text-accent">{p.name}</Link>
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <PriceTag price={p.price} />
                    <SpecStatusBadge status={p.specStatus} />
                  </div>
                  <div className="mt-2">
                    <AddToBuildButton productId={p.id} />
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          {sectionTitles.map((title) => (
            <tbody key={title}>
              <tr className="hover:bg-transparent!">
                <td colSpan={products.length + 1} className="bg-panel label py-2!">{title}</td>
              </tr>
              {rowsFor(title).map((row) => {
                const values = row.cells.map((c) => c?.value ?? "—");
                const differs = new Set(values).size > 1;
                const best = bestIndex(row.cells);
                return (
                  <tr key={row.key} className={clsx(differs && "bg-accent-soft/40")}>
                    <td className="text-muted align-top">{row.label}</td>
                    {row.cells.map((c, i) => (
                      <td key={i} className={clsx("align-top whitespace-normal text-[13px]", best.has(i) && "text-ok font-medium", c?.value === "Not published" && "text-faint italic")}>
                        {c?.value ?? "—"}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          ))}
        </table>
      </div>
    </div>
  );
}

export default function ComparePage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <>
      <PageHeader title="Compare components" subtitle="Side-by-side specifications for up to four products of the same category." />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <Comparison searchParams={searchParams} />
      </Suspense>
    </>
  );
}
