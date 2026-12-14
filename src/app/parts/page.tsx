import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ProductGlyph } from "@/components/product-glyph";
import { PageHeader, Skeleton } from "@/components/ui";
import { CATEGORIES } from "@/lib/domain/categories";
import { getCatalogStats, getManufacturers } from "@/lib/server/catalog";

export const metadata: Metadata = { title: "Parts database" };

async function Categories() {
  const stats = await getCatalogStats();
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {CATEGORIES.map((c) => (
        <Link key={c.key} href={`/parts/${c.slug}`} className="card group flex gap-4 p-4 transition-colors hover:border-line-strong hover:bg-raised">
          <ProductGlyph category={c.key} className="size-12 shrink-0 group-hover:text-accent transition-colors" />
          <div className="min-w-0">
            <div className="flex items-baseline gap-2">
              <h2 className="font-medium">{c.label}</h2>
              <span className="text-xs text-faint num">{stats.counts[c.key]}</span>
            </div>
            <p className="mt-1 text-[13px] text-muted leading-relaxed">{c.description}</p>
          </div>
        </Link>
      ))}
    </div>
  );
}

async function Manufacturers() {
  const list = await getManufacturers();
  return (
    <div className="flex flex-wrap gap-2">
      {list
        .filter((m) => m._count.products > 0)
        .map((m) => (
          <Link key={m.slug} href={`/search?q=${encodeURIComponent(m.name)}`} className="badge h-7 px-2.5 text-xs font-medium hover:border-faint">
            {m.name} <span className="text-faint num">{m._count.products}</span>
          </Link>
        ))}
    </div>
  );
}

export default function PartsIndexPage() {
  return (
    <>
      <PageHeader title="Parts database" subtitle="Every product lists its specifications, sources and verification status. Select a category to filter, sort, compare and add parts to your build." />
      <Suspense fallback={<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 9 }, (_, i) => <Skeleton key={i} className="h-28" />)}</div>}>
        <Categories />
      </Suspense>
      <section className="mt-10">
        <h2 className="text-[15px] font-semibold mb-3">Manufacturers</h2>
        <Suspense fallback={<Skeleton className="h-16" />}>
          <Manufacturers />
        </Suspense>
      </section>
    </>
  );
}
