import { cacheLife, cacheTag } from "next/cache";
import { evaluateBuild } from "@/lib/compat";
import type { CompatStatus, Severity } from "@/lib/compat/types";
import { CATEGORY_BY_KEY } from "@/lib/domain/categories";
import type { CategoryKey } from "@/lib/domain/enums";
import type { AnyProduct } from "@/lib/domain/product";
import { CATALOG_TAG, getCategoryProducts } from "./catalog";

/** Which counterpart categories to check a product against, and which rules decide the pairing. */
const PAIRINGS: Partial<Record<CategoryKey, Array<{ with: CategoryKey; rules: string[] }>>> = {
  cpu: [
    { with: "motherboard", rules: ["platform.cpu-socket", "platform.cpu-support"] },
    { with: "cooler", rules: ["cooling.cooler-socket", "cooling.cooler-capacity"] },
  ],
  motherboard: [
    { with: "cpu", rules: ["platform.cpu-socket", "platform.cpu-support"] },
    { with: "memory", rules: ["memory.type", "memory.ecc"] },
    { with: "chassis", rules: ["physical.form-factor"] },
  ],
  memory: [{ with: "motherboard", rules: ["memory.type", "memory.ecc"] }],
  cooler: [{ with: "cpu", rules: ["cooling.cooler-socket", "cooling.cooler-capacity"] }],
  gpu: [{ with: "chassis", rules: ["physical.gpu-clearance", "cooling.gpu-airflow", "expansion.slots", "accelerators.form-factor"] }],
  chassis: [
    { with: "motherboard", rules: ["physical.form-factor"] },
    { with: "psu", rules: ["power.psu-fit"] },
  ],
  psu: [{ with: "chassis", rules: ["power.psu-fit"] }],
};

export interface PairingRow {
  slug: string;
  name: string;
  status: CompatStatus;
  issues: Array<{ severity: Severity; title: string; message: string }>;
}
export interface PairingGroup {
  category: CategoryKey;
  title: string;
  rows: PairingRow[];
}

const RANK: Record<Severity, number> = { pass: 0, warn: 1, fail: 2 };

/**
 * Runs the real compatibility engine on two-part builds (this product + each
 * counterpart) and keeps only the rules that decide that pairing.
 */
export async function getPairings(product: AnyProduct): Promise<PairingGroup[]> {
  "use cache";
  cacheTag(CATALOG_TAG);
  cacheLife("hours");
  const defs = PAIRINGS[product.category] ?? [];
  const groups: PairingGroup[] = [];
  for (const def of defs) {
    const candidates = await getCategoryProducts(def.with);
    const rows: PairingRow[] = [];
    for (const c of candidates) {
      const ev = evaluateBuild({
        inputVoltage: 230,
        items: [
          { itemId: "a", product, quantity: 1 },
          { itemId: "b", product: c, quantity: 1 },
        ],
      });
      const relevant = ev.results.filter((r) => def.rules.includes(r.ruleId) && (r.itemIds.length === 0 || r.itemIds.includes("b") || r.itemIds.includes("a")));
      if (!relevant.length) continue;
      let worst: Severity = "pass";
      for (const r of relevant) if (RANK[r.severity] > RANK[worst]) worst = r.severity;
      rows.push({
        slug: c.slug,
        name: c.name,
        status: worst === "pass" ? "compatible" : worst === "warn" ? "warning" : "incompatible",
        issues: relevant.filter((r) => r.severity !== "pass").map((r) => ({ severity: r.severity, title: r.title, message: r.message })),
      });
    }
    const order: Record<CompatStatus, number> = { compatible: 0, warning: 1, incompatible: 2 };
    rows.sort((a, b) => order[a.status] - order[b.status] || a.name.localeCompare(b.name));
    groups.push({ category: def.with, title: CATEGORY_BY_KEY[def.with].label, rows });
  }
  return groups;
}
