import { ChevronLeft, ChevronRight } from "lucide-react";
import clsx from "clsx";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AddToBuildButton } from "@/components/parts/add-to-build";
import { CompareCheckbox, CompareTray } from "@/components/parts/compare-controls";
import { FacetSidebar, ListToolbar } from "@/components/parts/facet-sidebar";
import { GlyphFrame } from "@/components/product-glyph";
import { EmptyState, PageHeader, PriceTag, Skeleton, SpecStatusBadge } from "@/components/ui";
import { columnsFor } from "@/lib/catalog/columns";
import { applyListQuery, parseListQuery, toSearchParams } from "@/lib/catalog/filter";
import { CATEGORIES, CATEGORY_BY_SLUG } from "@/lib/domain/categories";
import { getCategoryProducts } from "@/lib/server/catalog";

type Params = Promise<{ category: string }>;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export function generateStaticParams() {
  return CATEGORIES.map((c) => ({ category: c.slug }));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const meta = CATEGORY_BY_SLUG[(await params).category];
  return { title: meta ? `${meta.label} database` : "Parts", description: meta?.description };
}

async function Header({ params }: { params: Params }) {
  const meta = CATEGORY_BY_SLUG[(await params).category];
  if (!meta) notFound();
  return (
    <PageHeader
      eyebrow={<Link href="/parts" className="hover:text-fg">Parts</Link>}
      title={meta.label}
      subtitle={meta.description}
    />
  );
}

async function Listing({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  const meta = CATEGORY_BY_SLUG[(await params).category];
  if (!meta) notFound();
  const query = parseListQuery(await searchParams);
  const products = await getCategoryProducts(meta.key);
  const result = applyListQuery(products, meta.key, query);
  const columns = columnsFor(meta.key);
  const basePath = `/parts/${meta.slug}`;
  const pageHref = (page: number) => {
    const sp = toSearchParams({ ...query, page });
    return `${basePath}${sp.size ? `?${sp}` : ""}`;
  };
  const sortOptions = [
    { key: "name", label: "Name" },
    { key: "price", label: "Price" },
    { key: "release", label: "Release date" },
    ...columns.filter((c) => c.sort).map((c) => ({ key: c.key, label: c.label })),
  ];

  return (
    <div className="grid gap-6 lg:grid-cols-[220px_minmax(0,1fr)]">
      <FacetSidebar basePath={basePath} query={query} facets={result.facets} />
      <div className="min-w-0 space-y-3">
        <ListToolbar basePath={basePath} query={query} sortOptions={sortOptions} />
        <div className="text-xs text-muted num">
          {result.total} of {products.length} {meta.label.toLowerCase()}
        </div>
        {result.items.length === 0 ? (
          <EmptyState title="No products match these filters" action={<Link href={basePath} className="btn">Clear filters</Link>}>
            Try removing a filter or searching for a different term.
          </EmptyState>
        ) : (
          <div className="card overflow-x-auto">
            <table className="tbl">
              <thead>
                <tr>
                  <th className="w-px" aria-label="Compare" />
                  <th>Product</th>
                  {columns.map((c) => (
                    <th key={c.key} className={clsx("hidden md:table-cell", c.align === "right" && "text-right")}>{c.label}</th>
                  ))}
                  <th className="text-right">Price</th>
                  <th className="w-px" aria-label="Add" />
                </tr>
              </thead>
              <tbody>
                {result.items.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <CompareCheckbox category={meta.key} slug={p.slug} name={p.name} />
                    </td>
                    <td className="min-w-[240px]">
                      <div className="flex items-center gap-3">
                        <GlyphFrame category={p.category} size="sm" imageUrl={p.imageUrl} alt={p.name} />
                        <div className="min-w-0">
                          <Link href={`${basePath}/${p.slug}`} className="font-medium hover:text-accent">{p.name}</Link>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-faint">
                            <span>{p.partNumber ?? p.subtype}</span>
                            {p.specStatus !== "COMPILED" && <SpecStatusBadge status={p.specStatus} />}
                          </div>
                        </div>
                      </div>
                    </td>
                    {columns.map((c) => (
                      <td key={c.key} className={clsx("hidden md:table-cell text-muted whitespace-nowrap", c.align === "right" && "text-right num")}>{c.value(p)}</td>
                    ))}
                    <td className="text-right whitespace-nowrap">
                      <PriceTag price={p.price} />
                    </td>
                    <td>
                      <AddToBuildButton productId={p.id} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {result.pageCount > 1 && (
          <nav className="flex items-center justify-end gap-2 text-xs text-muted" aria-label="Pagination">
            <span className="num">Page {result.page} of {result.pageCount}</span>
            <Link className={clsx("btn btn-sm btn-icon", result.page <= 1 && "pointer-events-none opacity-40")} href={pageHref(result.page - 1)} aria-label="Previous page">
              <ChevronLeft className="size-3.5" />
            </Link>
            <Link className={clsx("btn btn-sm btn-icon", result.page >= result.pageCount && "pointer-events-none opacity-40")} href={pageHref(result.page + 1)} aria-label="Next page">
              <ChevronRight className="size-3.5" />
            </Link>
          </nav>
        )}
      </div>
      <CompareTray categoryLabels={Object.fromEntries(CATEGORIES.map((c) => [c.key, c.label.toLowerCase()]))} />
    </div>
  );
}

function ListingSkeleton() {
  return (
    <div className="grid gap-6 lg:grid-cols-[220px_minmax(0,1fr)]">
      <div className="space-y-3">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-5" />)}</div>
      <div className="space-y-3">
        <Skeleton className="h-9" />
        <div className="card p-3 space-y-3">{Array.from({ length: 10 }, (_, i) => <Skeleton key={i} className="h-10" />)}</div>
      </div>
    </div>
  );
}

export default function CategoryPage({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  return (
    <>
      <Suspense fallback={<Skeleton className="h-16 w-80 mb-6" />}>
        <Header params={params} />
      </Suspense>
      <Suspense fallback={<ListingSkeleton />}>
        <Listing params={params} searchParams={searchParams} />
      </Suspense>
    </>
  );
}
