import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { GlyphFrame } from "@/components/product-glyph";
import { EmptyState, PageHeader, PriceTag, Skeleton } from "@/components/ui";
import { keySpecs } from "@/lib/catalog/columns";
import { CATEGORIES, CATEGORY_BY_KEY } from "@/lib/domain/categories";
import { searchCatalog } from "@/lib/server/catalog";

export const metadata: Metadata = { title: "Search" };

async function Results({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const raw = (await searchParams).q;
  const q = (Array.isArray(raw) ? raw[0] : raw ?? "").trim().slice(0, 120);
  if (q.length < 2) return <EmptyState title="Type at least two characters to search" />;
  const results = await searchCatalog(q, 100);
  if (!results.length) {
    return (
      <EmptyState title={`No products match “${q}”`} action={<Link href="/parts" className="btn">Browse categories</Link>}>
        Search matches manufacturer, model, part number and key specifications (for example “SP5”, “RDIMM 64GB”, “400G”).
      </EmptyState>
    );
  }
  return (
    <div className="space-y-6">
      <p className="text-sm text-muted num">{results.length} results for “{q}”</p>
      {CATEGORIES.map((c) => {
        const rows = results.filter((p) => p.category === c.key);
        if (!rows.length) return null;
        return (
          <section key={c.key}>
            <h2 className="text-[13px] font-semibold mb-2">
              <Link href={`/parts/${c.slug}?q=${encodeURIComponent(q)}`} className="hover:text-accent">{c.label}</Link>{" "}
              <span className="text-faint font-normal num">{rows.length}</span>
            </h2>
            <div className="card divide-y divide-line">
              {rows.map((p) => (
                <Link key={p.id} href={`/parts/${CATEGORY_BY_KEY[p.category].slug}/${p.slug}`} className="flex items-center gap-3 px-3 py-2.5 hover:bg-raised">
                  <GlyphFrame category={p.category} size="sm" imageUrl={p.imageUrl} alt={p.name} />
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] font-medium truncate">{p.name}</div>
                    <div className="text-xs text-muted truncate">{keySpecs(p)}</div>
                  </div>
                  <PriceTag price={p.price} />
                </Link>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

export default function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  return (
    <>
      <PageHeader title="Search" />
      <Suspense fallback={<Skeleton className="h-64" />}>
        <Results searchParams={searchParams} />
      </Suspense>
    </>
  );
}
