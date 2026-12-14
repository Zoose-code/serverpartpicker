import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { z } from "zod";
import type { Category } from "@/generated/prisma/client";
import { buildSearchText } from "@/lib/catalog/search-text";
import { CATEGORY_KEYS } from "@/lib/domain/enums";
import { SPEC_SCHEMAS } from "@/lib/domain/specs";
import { requireAdmin } from "@/lib/server/admin";
import { CATALOG_TAG } from "@/lib/server/catalog";
import { prisma } from "@/lib/server/db";
import { handle, readJson } from "@/lib/server/errors";

const productSchema = z.object({
  slug: z.string().regex(/^[a-z0-9][a-z0-9-]{1,118}$/, "slug must be lowercase letters, digits and dashes"),
  category: z.enum(CATEGORY_KEYS),
  subtype: z.string().min(1).max(80),
  manufacturer: z.object({ slug: z.string().regex(/^[a-z0-9-]{2,60}$/), name: z.string().min(1).max(80), website: z.url().nullable().optional() }),
  model: z.string().min(1).max(160),
  partNumber: z.string().max(80).nullable().optional(),
  series: z.string().max(80).nullable().optional(),
  releaseDate: z.iso.date().nullable().optional(),
  msrpUsd: z.number().positive().nullable().optional(),
  msrpNote: z.string().max(200).nullable().optional(),
  specs: z.unknown(),
  specStatus: z.enum(["CROSS_CHECKED", "COMPILED", "INCOMPLETE"]),
  sources: z.array(z.object({ label: z.string().max(200), url: z.url() })).min(1, "At least one source is required"),
  notes: z.string().max(4000).nullable().optional(),
});

const importSchema = z.object({ products: z.array(productSchema).min(1).max(500) });

/**
 * POST /api/admin/products — import or update products (Bearer ADMIN_TOKEN).
 * Every product's specs are validated against its category schema; if any
 * product is invalid nothing is written. Prices are not accepted here: they
 * come from price providers (see npm run prices:sync).
 */
export async function POST(req: Request) {
  return handle(async () => {
    requireAdmin(req);
    const { products } = await readJson(req, importSchema);

    const errors: Array<{ slug: string; issues: string[] }> = [];
    const valid = products.map((p) => {
      const parsed = SPEC_SCHEMAS[p.category].safeParse(p.specs);
      if (!parsed.success) errors.push({ slug: p.slug, issues: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`) });
      return { ...p, specs: parsed.success ? parsed.data : null };
    });
    if (errors.length) return NextResponse.json({ error: { message: "Spec validation failed; nothing was imported", details: errors } }, { status: 422 });

    let created = 0;
    let updated = 0;
    await prisma.$transaction(async (tx) => {
      for (const p of valid) {
        const m = await tx.manufacturer.upsert({
          where: { slug: p.manufacturer.slug },
          update: {},
          create: { slug: p.manufacturer.slug, name: p.manufacturer.name, website: p.manufacturer.website ?? null },
        });
        const data = {
          category: p.category.toUpperCase() as Category,
          subtype: p.subtype,
          manufacturerId: m.id,
          model: p.model,
          partNumber: p.partNumber ?? null,
          series: p.series ?? null,
          releaseDate: p.releaseDate ? new Date(`${p.releaseDate}T00:00:00Z`) : null,
          msrpUsd: p.msrpUsd ?? null,
          msrpNote: p.msrpNote ?? null,
          specs: p.specs as object,
          specStatus: p.specStatus,
          specSources: p.sources,
          notes: p.notes ?? null,
          searchText: buildSearchText({ ...p, specs: p.specs!, manufacturerName: m.name } as Parameters<typeof buildSearchText>[0]),
        };
        const exists = await tx.product.findUnique({ where: { slug: p.slug }, select: { id: true } });
        if (exists) {
          await tx.product.update({ where: { slug: p.slug }, data });
          updated++;
        } else {
          await tx.product.create({ data: { slug: p.slug, ...data } });
          created++;
        }
      }
    });
    revalidateTag(CATALOG_TAG, { expire: 0 });
    return NextResponse.json({ created, updated });
  });
}
