/**
 * Pulls prices from the configured providers and upserts offers.
 *
 *   PRICE_CSV=./prices.csv npm run prices:sync
 *
 * Run through the launcher (npm run prices:sync), which provides DATABASE_URL for the bundled database.
 * After syncing, the running app's catalogue cache is revalidated through
 * POST /api/admin/revalidate when APP_URL and ADMIN_TOKEN are set (otherwise
 * cached pages refresh within the cache lifetime, at most a few hours).
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { csvPriceProvider } from "../src/lib/pricing/csv-provider";
import type { PriceProvider } from "../src/lib/pricing/provider";

async function main() {
  const providers: PriceProvider[] = [];
  if (process.env.PRICE_CSV) providers.push(csvPriceProvider(process.env.PRICE_CSV));
  if (!providers.length) {
    console.log("No price providers configured. Set PRICE_CSV=<file> (see README: Pricing).");
    return;
  }
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });
  try {
    const products = await prisma.product.findMany({ select: { id: true, slug: true, model: true, partNumber: true, manufacturer: { select: { name: true } } } });
    const bySlug = new Map(products.map((p) => [p.slug, p]));
    const refs = products.map((p) => ({ slug: p.slug, manufacturer: p.manufacturer.name, model: p.model, partNumber: p.partNumber }));
    for (const provider of providers) {
      const quotes = await provider.quote(refs);
      let written = 0;
      for (const q of quotes) {
        const product = bySlug.get(q.slug);
        if (!product) {
          console.warn(`[${provider.id}] unknown product slug "${q.slug}" — skipped`);
          continue;
        }
        const retailer = await prisma.retailer.upsert({
          where: { slug: q.retailer.slug },
          update: { name: q.retailer.name },
          create: { slug: q.retailer.slug, name: q.retailer.name, website: q.retailer.website, isSample: provider.isSample },
        });
        await prisma.offer.upsert({
          where: { productId_retailerId: { productId: product.id, retailerId: retailer.id } },
          update: { priceUsd: q.priceUsd, url: q.url, availability: q.availability, isSample: provider.isSample, source: provider.id, lastCheckedAt: new Date() },
          create: { productId: product.id, retailerId: retailer.id, priceUsd: q.priceUsd, url: q.url, availability: q.availability, isSample: provider.isSample, source: provider.id },
        });
        written++;
      }
      console.log(`[${provider.id}] ${written} offers written from ${quotes.length} quotes`);
    }
  } finally {
    await prisma.$disconnect();
  }
  if (process.env.APP_URL && process.env.ADMIN_TOKEN) {
    const res = await fetch(new URL("/api/admin/revalidate", process.env.APP_URL), { method: "POST", headers: { authorization: `Bearer ${process.env.ADMIN_TOKEN}` } });
    console.log(`Cache revalidation: HTTP ${res.status}`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
