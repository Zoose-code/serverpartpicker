/**
 * Seeds manufacturers, the verified product catalogue, clearly labelled sample
 * offers and the featured example builds. Idempotent: safe to run repeatedly.
 *
 *   npm run db:seed
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Category } from "../src/generated/prisma/client";
import { buildSearchText } from "../src/lib/catalog/search-text";
import { SPEC_SCHEMAS } from "../src/lib/domain/specs";
import { FEATURED_BUILDS } from "./data/builds";
import { MANUFACTURERS, SEED_PRODUCTS } from "./data/index";

export const SAMPLE_RETAILER = {
  slug: "sample-data",
  name: "Sample data (not live)",
  website: null,
  isSample: true,
} as const;

function parseReleaseDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const iso = /^\d{4}-\d{2}$/.test(value) ? `${value}-01` : value;
  const d = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) throw new Error(`Invalid release date "${value}"`);
  return d;
}

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not set");
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

  try {
    // 1. Validate everything before writing anything.
    const problems: string[] = [];
    const slugs = new Set<string>();
    for (const p of SEED_PRODUCTS) {
      if (slugs.has(p.slug)) problems.push(`duplicate slug ${p.slug}`);
      slugs.add(p.slug);
      const parsed = SPEC_SCHEMAS[p.category].safeParse(p.specs);
      if (!parsed.success) problems.push(`${p.slug}: ${parsed.error.issues.map((i) => `${i.path.join(".")} ${i.message}`).join("; ")}`);
      if (!MANUFACTURERS.some((m) => m.slug === p.manufacturer)) problems.push(`${p.slug}: unknown manufacturer ${p.manufacturer}`);
    }
    for (const b of FEATURED_BUILDS) {
      for (const [slug] of b.items) if (!slugs.has(slug)) problems.push(`build ${b.id}: unknown product ${slug}`);
    }
    if (problems.length) throw new Error(`Seed data failed validation:\n  ${problems.join("\n  ")}`);

    // 2. Manufacturers.
    const mfgIds = new Map<string, string>();
    for (const m of MANUFACTURERS) {
      const row = await prisma.manufacturer.upsert({
        where: { slug: m.slug },
        update: { name: m.name, website: m.website },
        create: { slug: m.slug, name: m.name, website: m.website },
      });
      mfgIds.set(m.slug, row.id);
    }

    // 3. Sample retailer: every seeded price is attached to it and flagged isSample.
    const retailer = await prisma.retailer.upsert({
      where: { slug: SAMPLE_RETAILER.slug },
      update: { name: SAMPLE_RETAILER.name, isSample: true },
      create: { ...SAMPLE_RETAILER },
    });

    // 4. Products and sample offers.
    let offers = 0;
    for (const p of SEED_PRODUCTS) {
      const manufacturerName = MANUFACTURERS.find((m) => m.slug === p.manufacturer)!.name;
      const data = {
        category: p.category.toUpperCase() as Category,
        subtype: p.subtype,
        manufacturerId: mfgIds.get(p.manufacturer)!,
        model: p.model,
        partNumber: p.partNumber ?? null,
        series: p.series ?? null,
        releaseDate: parseReleaseDate(p.releaseDate),
        msrpUsd: p.msrpUsd ?? null,
        msrpNote: p.msrpNote ?? null,
        specs: p.specs as object,
        specStatus: p.specStatus,
        specSources: (p.sources ?? []) as object[],
        notes: p.notes ?? null,
        searchText: buildSearchText({ ...p, manufacturerName }),
      };
      const product = await prisma.product.upsert({ where: { slug: p.slug }, update: data, create: { slug: p.slug, ...data } });

      if (p.sample) {
        await prisma.offer.upsert({
          where: { productId_retailerId: { productId: product.id, retailerId: retailer.id } },
          update: { priceUsd: p.sample.priceUsd, availability: p.sample.availability ?? "UNKNOWN", isSample: true, source: "seed", lastCheckedAt: new Date() },
          create: {
            productId: product.id,
            retailerId: retailer.id,
            priceUsd: p.sample.priceUsd,
            availability: p.sample.availability ?? "UNKNOWN",
            isSample: true,
            source: "seed",
            url: null,
          },
        });
        offers++;
      } else {
        await prisma.offer.deleteMany({ where: { productId: product.id, retailerId: retailer.id } });
      }
    }

    // 5. Featured builds (read-only: no owner token).
    const productIds = new Map(
      (await prisma.product.findMany({ select: { id: true, slug: true } })).map((p) => [p.slug, p.id]),
    );
    for (const b of FEATURED_BUILDS) {
      const fields = {
        name: b.name,
        description: b.description,
        useCase: b.useCase,
        inputVoltage: b.inputVoltage,
        aiMode: b.aiMode,
        visibility: "PUBLIC" as const,
        featured: true,
        ownerTokenHash: null,
      };
      await prisma.$transaction([
        prisma.build.upsert({ where: { id: b.id }, update: fields, create: { id: b.id, ...fields } }),
        prisma.buildItem.deleteMany({ where: { buildId: b.id } }),
        prisma.buildItem.createMany({
          data: b.items.map(([slug, quantity]) => ({ buildId: b.id, productId: productIds.get(slug)!, quantity })),
        }),
      ]);
    }

    console.log(
      `Seeded ${MANUFACTURERS.length} manufacturers, ${SEED_PRODUCTS.length} products, ${offers} sample offers, ${FEATURED_BUILDS.length} featured builds.`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
