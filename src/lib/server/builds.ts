import type { Prisma } from "@/generated/prisma/client";
import { evaluateBuild, type Evaluation } from "@/lib/compat";
import { CATEGORY_BY_KEY, fromDbCategory } from "@/lib/domain/categories";
import type { AnyProduct } from "@/lib/domain/product";
import { prisma } from "./db";
import { ApiError } from "./errors";
import { productInclude, toProduct } from "./mappers";
import { newBuildId } from "./owner";

export const USE_CASES = ["general", "ai", "homelab", "workstation", "storage", "virtualization"] as const;
export type UseCase = (typeof USE_CASES)[number];
export { USE_CASE_LABELS } from "./build-labels";
export const INPUT_VOLTAGES = [120, 208, 230] as const;

const buildInclude = {
  items: { include: { product: { include: productInclude } }, orderBy: { addedAt: "asc" } },
} satisfies Prisma.BuildInclude;
type BuildRow = Prisma.BuildGetPayload<{ include: typeof buildInclude }>;

export interface BuildItemView {
  id: string;
  quantity: number;
  product: AnyProduct;
}

export interface BuildTotals {
  priceUsd: number;
  pricedLines: number;
  unpricedLines: number;
  /** True when every price in the total comes from sample data. */
  sampleOnly: boolean;
}

export interface BuildView {
  id: string;
  name: string;
  description: string | null;
  useCase: UseCase;
  visibility: "UNLISTED" | "PUBLIC";
  featured: boolean;
  inputVoltage: number;
  aiMode: boolean;
  isOwner: boolean;
  createdAt: string;
  updatedAt: string;
  items: BuildItemView[];
  evaluation: Evaluation;
  totals: BuildTotals;
}

export interface BuildSummaryView {
  id: string;
  name: string;
  description: string | null;
  useCase: UseCase;
  featured: boolean;
  visibility: "UNLISTED" | "PUBLIC";
  isOwner: boolean;
  updatedAt: string;
  itemCount: number;
  status: Evaluation["status"];
  counts: Evaluation["counts"];
  missing: number;
  totals: BuildTotals;
  highlights: { cpu: string | null; cores: number; memoryGB: number; gpus: number; vramGB: number; storageTB: number };
}

function totalsOf(items: BuildItemView[]): BuildTotals {
  let priceUsd = 0;
  let pricedLines = 0;
  let unpricedLines = 0;
  let sampleOnly = true;
  for (const i of items) {
    if (i.product.price) {
      priceUsd += i.product.price.amountUsd * i.quantity;
      pricedLines++;
      if (!i.product.price.isSample) sampleOnly = false;
    } else unpricedLines++;
  }
  return { priceUsd: Math.round(priceUsd * 100) / 100, pricedLines, unpricedLines, sampleOnly: pricedLines > 0 && sampleOnly };
}

function itemsOf(row: BuildRow): BuildItemView[] {
  return row.items
    .map((i) => {
      const product = toProduct(i.product);
      return product ? { id: i.id, quantity: i.quantity, product } : null;
    })
    .filter((i): i is BuildItemView => i !== null);
}

export function evaluateItems(items: BuildItemView[], inputVoltage: number): Evaluation {
  return evaluateBuild({
    inputVoltage,
    items: items.map((i) => ({ itemId: i.id, product: i.product, quantity: i.quantity })),
  });
}

function toView(row: BuildRow, ownerHash: string | null): BuildView {
  const items = itemsOf(row);
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    useCase: (USE_CASES as readonly string[]).includes(row.useCase) ? (row.useCase as UseCase) : "general",
    visibility: row.visibility,
    featured: row.featured,
    inputVoltage: row.inputVoltage,
    aiMode: row.aiMode,
    isOwner: !!ownerHash && row.ownerTokenHash === ownerHash,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    items,
    evaluation: evaluateItems(items, row.inputVoltage),
    totals: totalsOf(items),
  };
}

function toSummary(view: BuildView): BuildSummaryView {
  const s = view.evaluation.summary;
  const cpu = view.items.find((i) => i.product.category === "cpu");
  return {
    id: view.id,
    name: view.name,
    description: view.description,
    useCase: view.useCase,
    featured: view.featured,
    visibility: view.visibility,
    isOwner: view.isOwner,
    updatedAt: view.updatedAt,
    itemCount: view.items.reduce((n, i) => n + i.quantity, 0),
    status: view.evaluation.status,
    counts: view.evaluation.counts,
    missing: view.evaluation.missing.length,
    totals: view.totals,
    highlights: {
      cpu: cpu ? `${cpu.quantity > 1 ? `${cpu.quantity}× ` : ""}${cpu.product.model}` : null,
      cores: s.cores,
      memoryGB: s.memoryGB,
      gpus: s.gpuCount,
      vramGB: s.vramGB,
      storageTB: s.storageTB,
    },
  };
}

async function loadRow(id: string): Promise<BuildRow | null> {
  return prisma.build.findUnique({ where: { id }, include: buildInclude });
}

export async function getBuildView(id: string, ownerHash: string | null): Promise<BuildView | null> {
  const row = await loadRow(id);
  return row ? toView(row, ownerHash) : null;
}

async function requireOwned(id: string, ownerHash: string | null): Promise<void> {
  const row = await prisma.build.findUnique({ where: { id }, select: { ownerTokenHash: true } });
  if (!row) throw new ApiError(404, "Build not found");
  if (!ownerHash || row.ownerTokenHash !== ownerHash) {
    throw new ApiError(403, "Only the browser that created this build can edit it. Clone it to make your own copy.");
  }
}

async function freshView(id: string, ownerHash: string | null): Promise<BuildView> {
  const view = await getBuildView(id, ownerHash);
  if (!view) throw new ApiError(404, "Build not found");
  return view;
}

async function touch(id: string) {
  await prisma.build.update({ where: { id }, data: { updatedAt: new Date() } });
}

async function productForAdd(productId: string) {
  const product = await prisma.product.findFirst({
    where: { OR: [{ id: productId }, { slug: productId }] },
    select: { id: true, category: true, model: true },
  });
  if (!product) throw new ApiError(404, "Product not found");
  return { ...product, meta: CATEGORY_BY_KEY[fromDbCategory(product.category)] };
}

export interface NewBuildInput {
  name?: string;
  description?: string | null;
  useCase?: UseCase;
  inputVoltage?: number;
  aiMode?: boolean;
  items?: Array<{ productId: string; quantity: number }>;
}

export async function createBuild(ownerHash: string, input: NewBuildInput = {}): Promise<BuildView> {
  const items: Array<{ productId: string; quantity: number }> = [];
  for (const it of input.items ?? []) {
    const p = await productForAdd(it.productId);
    const existing = items.find((x) => x.productId === p.id);
    const quantity = Math.min(p.meta.maxQuantity, (existing?.quantity ?? 0) + it.quantity);
    if (existing) existing.quantity = quantity;
    else items.push({ productId: p.id, quantity });
  }
  for (let attempt = 0; attempt < 5; attempt++) {
    const id = newBuildId();
    try {
      await prisma.build.create({
        data: {
          id,
          name: input.name?.trim() || "Untitled build",
          description: input.description ?? null,
          useCase: input.useCase ?? "general",
          inputVoltage: input.inputVoltage ?? 230,
          aiMode: input.aiMode ?? false,
          ownerTokenHash: ownerHash,
          items: { create: items },
        },
      });
      return freshView(id, ownerHash);
    } catch (err) {
      if ((err as { code?: string }).code === "P2002") continue; // id collision: retry
      throw err;
    }
  }
  throw new ApiError(500, "Could not allocate a build id");
}

export async function addItem(id: string, ownerHash: string | null, productId: string, quantity = 1): Promise<BuildView> {
  await requireOwned(id, ownerHash);
  const p = await productForAdd(productId);
  const existing = await prisma.buildItem.findUnique({ where: { buildId_productId: { buildId: id, productId: p.id } } });
  const next = Math.min(p.meta.maxQuantity, (existing?.quantity ?? 0) + quantity);
  if (existing && existing.quantity >= p.meta.maxQuantity) {
    throw new ApiError(422, `A build can hold at most ${p.meta.maxQuantity} of one ${p.meta.singular.toLowerCase()}.`);
  }
  // Single-instance categories (board, chassis): adding a different one replaces it.
  if (p.meta.maxQuantity === 1) {
    await prisma.buildItem.deleteMany({ where: { buildId: id, product: { category: p.category }, NOT: { productId: p.id } } });
  }
  await prisma.buildItem.upsert({
    where: { buildId_productId: { buildId: id, productId: p.id } },
    update: { quantity: next },
    create: { buildId: id, productId: p.id, quantity: next },
  });
  await touch(id);
  return freshView(id, ownerHash);
}

export async function replaceItem(id: string, ownerHash: string | null, itemId: string, productId: string): Promise<BuildView> {
  await requireOwned(id, ownerHash);
  const item = await prisma.buildItem.findFirst({ where: { id: itemId, buildId: id }, include: { product: { select: { category: true } } } });
  if (!item) throw new ApiError(404, "Item not found in this build");
  const p = await productForAdd(productId);
  if (p.category !== item.product.category) throw new ApiError(422, "A replacement must be from the same category");
  await prisma.$transaction(async (tx) => {
    await tx.buildItem.delete({ where: { id: itemId } });
    const existing = await tx.buildItem.findUnique({ where: { buildId_productId: { buildId: id, productId: p.id } } });
    const quantity = Math.min(p.meta.maxQuantity, (existing?.quantity ?? 0) + item.quantity);
    await tx.buildItem.upsert({
      where: { buildId_productId: { buildId: id, productId: p.id } },
      update: { quantity },
      create: { buildId: id, productId: p.id, quantity },
    });
  });
  await touch(id);
  return freshView(id, ownerHash);
}

export async function setItemQuantity(id: string, ownerHash: string | null, itemId: string, quantity: number): Promise<BuildView> {
  await requireOwned(id, ownerHash);
  const item = await prisma.buildItem.findFirst({ where: { id: itemId, buildId: id }, include: { product: { select: { category: true } } } });
  if (!item) throw new ApiError(404, "Item not found in this build");
  const meta = CATEGORY_BY_KEY[fromDbCategory(item.product.category)];
  if (quantity <= 0) await prisma.buildItem.delete({ where: { id: itemId } });
  else await prisma.buildItem.update({ where: { id: itemId }, data: { quantity: Math.min(meta.maxQuantity, quantity) } });
  await touch(id);
  return freshView(id, ownerHash);
}

export async function removeItem(id: string, ownerHash: string | null, itemId: string): Promise<BuildView> {
  return setItemQuantity(id, ownerHash, itemId, 0);
}

export interface BuildPatch {
  name?: string;
  description?: string | null;
  useCase?: UseCase;
  visibility?: "UNLISTED" | "PUBLIC";
  inputVoltage?: number;
  aiMode?: boolean;
}

export async function updateBuild(id: string, ownerHash: string | null, patch: BuildPatch): Promise<BuildView> {
  await requireOwned(id, ownerHash);
  await prisma.build.update({
    where: { id },
    data: {
      ...(patch.name !== undefined ? { name: patch.name.trim() || "Untitled build" } : {}),
      ...(patch.description !== undefined ? { description: patch.description?.trim() || null } : {}),
      ...(patch.useCase !== undefined ? { useCase: patch.useCase } : {}),
      ...(patch.visibility !== undefined ? { visibility: patch.visibility } : {}),
      ...(patch.inputVoltage !== undefined ? { inputVoltage: patch.inputVoltage } : {}),
      ...(patch.aiMode !== undefined ? { aiMode: patch.aiMode } : {}),
    },
  });
  return freshView(id, ownerHash);
}

export async function deleteBuild(id: string, ownerHash: string | null): Promise<void> {
  await requireOwned(id, ownerHash);
  await prisma.build.delete({ where: { id } });
}

export async function cloneBuild(id: string, ownerHash: string): Promise<BuildView> {
  const row = await loadRow(id);
  if (!row) throw new ApiError(404, "Build not found");
  return createBuild(ownerHash, {
    name: `${row.name} (copy)`.slice(0, 120),
    description: row.description,
    useCase: (USE_CASES as readonly string[]).includes(row.useCase) ? (row.useCase as UseCase) : "general",
    inputVoltage: row.inputVoltage,
    aiMode: row.aiMode,
    items: row.items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
  });
}

export async function listBuildSummaries(
  where: Prisma.BuildWhereInput,
  ownerHash: string | null,
  take = 50,
  orderBy: Prisma.BuildOrderByWithRelationInput[] = [{ updatedAt: "desc" }],
): Promise<BuildSummaryView[]> {
  const rows = await prisma.build.findMany({ where, include: buildInclude, orderBy, take });
  return rows.map((r) => toSummary(toView(r, ownerHash)));
}

export const listOwnedBuilds = (ownerHash: string | null) =>
  ownerHash ? listBuildSummaries({ ownerTokenHash: ownerHash }, ownerHash) : Promise.resolve([]);
/** Featured builds keep their seed order (creation order). */
export const listFeaturedBuilds = (ownerHash: string | null) => listBuildSummaries({ featured: true }, ownerHash, 12, [{ createdAt: "asc" }]);
export const listCommunityBuilds = (ownerHash: string | null) =>
  listBuildSummaries({ visibility: "PUBLIC", featured: false }, ownerHash, 50);
