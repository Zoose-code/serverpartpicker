import { ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AddToBuildButton } from "@/components/parts/add-to-build";
import { CompareButton, CompareTray } from "@/components/parts/compare-controls";
import { PairingsPanel } from "@/components/parts/pairings";
import { GlyphFrame } from "@/components/product-glyph";
import { AvailabilityText, SampleBadge, Skeleton, SpecStatusBadge } from "@/components/ui";
import { specSheet } from "@/lib/catalog/spec-sheet";
import { CATEGORIES, CATEGORY_BY_SLUG, SPEC_STATUS_LABELS } from "@/lib/domain/categories";
import { fmtDate, fmtDateTime, fmtUsd } from "@/lib/format";
import { getProductDetail } from "@/lib/server/catalog";
import { getPairings } from "@/lib/server/pairings";
import { getAllProductRoutes } from "@/lib/server/slugs";

type Params = Promise<{ category: string; slug: string }>;

export async function generateStaticParams() {
  return getAllProductRoutes();
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const detail = await getProductDetail(slug);
  if (!detail) return { title: "Product not found" };
  const p = detail.product;
  return { title: p.name, description: `${p.name} specifications, compatibility and pricing.` };
}

async function Pairings({ params }: { params: Params }) {
  const { slug } = await params;
  const detail = await getProductDetail(slug);
  if (!detail) return null;
  const groups = await getPairings(detail.product);
  if (!groups.length) return null;
  return <PairingsPanel groups={groups} productName={detail.product.model} />;
}

async function ProductBody({ params }: { params: Params }) {
  const { category, slug } = await params;
  const detail = await getProductDetail(slug);
  const meta = CATEGORY_BY_SLUG[category];
  if (!detail || !meta || detail.product.category !== meta.key) notFound();
  const p = detail.product;
  const sections = specSheet(p);
  const best = detail.offers[0];

  return (
    <div className="space-y-6">
      <nav className="text-xs text-muted" aria-label="Breadcrumb">
        <Link href="/parts" className="hover:text-fg">Parts</Link> <span className="text-faint">/</span>{" "}
        <Link href={`/parts/${meta.slug}`} className="hover:text-fg">{meta.label}</Link>
      </nav>

      <div className="grid gap-6 lg:grid-cols-[auto_minmax(0,1fr)_300px]">
        <GlyphFrame category={p.category} size="lg" imageUrl={p.imageUrl} alt={p.name} />
        <div className="min-w-0">
          <div className="text-xs text-muted">{p.manufacturer} · {p.subtype}</div>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">{p.model}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted">
            {p.partNumber && <span className="badge font-mono">{p.partNumber}</span>}
            {p.series && <span>{p.series}</span>}
            {p.releaseDate && <span>Released {fmtDate(p.releaseDate)}</span>}
            <SpecStatusBadge status={p.specStatus} />
          </div>
          <p className="mt-3 text-[13px] text-muted max-w-2xl">{SPEC_STATUS_LABELS[p.specStatus].description}</p>
          {detail.notes && <p className="mt-3 text-[13px] leading-relaxed max-w-2xl border-l-2 border-accent pl-3">{detail.notes}</p>}
        </div>
        <aside className="card p-4 space-y-3 self-start">
          <div>
            <div className="label">Price</div>
            {best ? (
              <div className="mt-1 flex items-center gap-2">
                <span className="text-2xl font-semibold num">{fmtUsd(best.amountUsd)}</span>
                {best.isSample && <SampleBadge />}
              </div>
            ) : (
              <div className="mt-1 text-sm text-muted">No price available</div>
            )}
            {best?.isSample && <p className="mt-1 text-[11px] text-muted">Illustrative sample price, not a live quote.</p>}
            {best && <AvailabilityText value={best.availability} />}
          </div>
          {p.msrpUsd !== null && (
            <div className="text-[13px]">
              <span className="text-muted">Manufacturer list price: </span>
              <span className="num">{fmtUsd(p.msrpUsd)}</span>
              {p.msrpNote && <div className="text-[11px] text-faint">{p.msrpNote}</div>}
            </div>
          )}
          <div className="flex flex-wrap gap-2 pt-1">
            <AddToBuildButton productId={p.id} size="md" label="Add to build" />
            <CompareButton category={p.category} slug={p.slug} />
          </div>
        </aside>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_420px]">
        <div className="space-y-6 min-w-0">
          {sections.map((s) => (
            <section key={s.title} className="card overflow-hidden">
              <h2 className="px-4 py-2.5 border-b border-line text-[13px] font-semibold">{s.title}</h2>
              <dl className="divide-y divide-line">
                {s.rows.map((r) => (
                  <div key={r.key} className="grid grid-cols-[minmax(140px,220px)_1fr] gap-4 px-4 py-2 text-[13px]">
                    <dt className="text-muted">{r.label}</dt>
                    <dd className={r.value === "Not published" ? "text-faint italic" : ""}>{r.value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
        <div className="space-y-6 min-w-0">
          <Suspense fallback={<Skeleton className="h-72" />}>
            <Pairings params={params} />
          </Suspense>
          <section className="card overflow-hidden">
            <h2 className="px-4 py-2.5 border-b border-line text-[13px] font-semibold">Sources</h2>
            {detail.sources.length ? (
              <ul className="divide-y divide-line">
                {detail.sources.map((s, i) => (
                  <li key={i} className="px-4 py-2 text-[13px]">
                    <a href={s.url} target="_blank" rel="noreferrer noopener" className="link inline-flex items-center gap-1">
                      {s.label} <ExternalLink className="size-3" />
                    </a>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-4 py-3 text-sm text-muted">No sources recorded.</p>
            )}
          </section>
          <section className="card overflow-hidden">
            <h2 className="px-4 py-2.5 border-b border-line text-[13px] font-semibold">Offers</h2>
            {detail.offers.length ? (
              <table className="tbl">
                <tbody>
                  {detail.offers.map((o, i) => (
                    <tr key={i}>
                      <td>
                        {o.url ? (
                          <a href={o.url} className="link" target="_blank" rel="noreferrer noopener">{o.retailer}</a>
                        ) : (
                          o.retailer
                        )}
                        <div className="text-[11px] text-faint">Checked {fmtDateTime(o.lastCheckedAt)}</div>
                      </td>
                      <td><AvailabilityText value={o.availability} /></td>
                      <td className="text-right num whitespace-nowrap">
                        {fmtUsd(o.amountUsd)} {o.isSample && <SampleBadge className="ml-1" />}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="px-4 py-3 text-sm text-muted">No offers. Prices come from configured price providers.</p>
            )}
          </section>
        </div>
      </div>
      <CompareTray categoryLabels={Object.fromEntries(CATEGORIES.map((c) => [c.key, c.label.toLowerCase()]))} />
    </div>
  );
}

function ProductSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-4 w-40" />
      <div className="flex gap-6">
        <Skeleton className="size-40" />
        <div className="flex-1 space-y-3">
          <Skeleton className="h-4 w-48" />
          <Skeleton className="h-8 w-96" />
          <Skeleton className="h-4 w-72" />
        </div>
      </div>
      <Skeleton className="h-96" />
    </div>
  );
}

export default function ProductPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<ProductSkeleton />}>
      <ProductBody params={params} />
    </Suspense>
  );
}
