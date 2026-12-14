import type { AnyProduct } from "@/lib/domain/product";
import type { CategoryKey } from "@/lib/domain/enums";
import { BuildContext } from "./context";
import { createSink, type Rule } from "./rule";
import { aiSummary, buildSummary } from "./summary";
import type { BuildInput, CheckResult, CompatStatus, Evaluation, MissingPart, Note, Severity } from "./types";
import { platformRules } from "./rules/platform";
import { memoryRules } from "./rules/memory";
import { expansionRules } from "./rules/expansion";
import { physicalRules } from "./rules/physical";
import { powerRules } from "./rules/power";
import { storageRules } from "./rules/storage";
import { coolingRules } from "./rules/cooling";
import { networkRules } from "./rules/network";
import { acceleratorRules } from "./rules/accelerators";

export * from "./types";
export { BuildContext } from "./context";

/** Ordered rule registry. The documentation page is generated from this list. */
export const RULES: Rule[] = [
  ...platformRules,
  ...memoryRules,
  ...expansionRules,
  ...physicalRules,
  ...powerRules,
  ...storageRules,
  ...coolingRules,
  ...networkRules,
  ...acceleratorRules,
];

const RANK: Record<Severity, number> = { pass: 0, warn: 1, fail: 2 };
export const severityToStatus = (s: Severity): CompatStatus => (s === "fail" ? "incompatible" : s === "warn" ? "warning" : "compatible");
export const worst = (a: Severity, b: Severity): Severity => (RANK[a] >= RANK[b] ? a : b);

function missingParts(ctx: BuildContext): MissingPart[] {
  const missing: MissingPart[] = [];
  const blade = ctx.chassis?.product.specs.bladeOnly ?? false;
  const need = (c: CategoryKey, reason: string) => {
    if (ctx.qty(c) === 0) missing.push({ category: c, reason });
  };
  need("cpu", "Add at least one processor.");
  if (!blade) need("motherboard", "Add a motherboard.");
  need("memory", "Add memory modules.");
  need("storage", "Add a boot/data drive.");
  need("chassis", "Add a chassis.");
  if (ctx.qty("psu") === 0 && !ctx.chassis?.product.specs.psu.included) need("psu", "Add a power supply (or a chassis that includes PSUs).");
  if (ctx.cpuCount > 0 && ctx.of("cooler").filter((c) => c.product.specs.type !== "Fan").length === 0 && !ctx.board?.product.specs.includedCooling) {
    missing.push({ category: "cooler", reason: "Add a CPU cooler for each processor." });
  }
  return missing;
}

export function evaluateBuild(input: BuildInput): Evaluation {
  const ctx = new BuildContext(input);
  const results: CheckResult[] = [];
  const notes: Note[] = [];
  for (const rule of RULES) {
    try {
      rule.run(ctx, createSink(rule, results, notes));
    } catch (err) {
      // A defect in one rule must never hide the rest of the report.
      results.push({
        ruleId: rule.id,
        group: rule.group,
        severity: "warn",
        title: "Check could not be completed",
        message: `The "${rule.title}" check failed to run (${err instanceof Error ? err.message : "unknown error"}). Treat this area as unverified.`,
        itemIds: [],
      });
    }
  }

  const counts: Record<Severity, number> = { pass: 0, warn: 0, fail: 0 };
  let overall: Severity = "pass";
  const perItem = new Map<string, Severity>();
  for (const r of results) {
    counts[r.severity]++;
    overall = worst(overall, r.severity);
    for (const id of r.itemIds) perItem.set(id, worst(perItem.get(id) ?? "pass", r.severity));
  }
  const itemStatus: Record<string, CompatStatus> = {};
  for (const item of ctx.items) itemStatus[item.itemId] = severityToStatus(perItem.get(item.itemId) ?? "pass");

  const order: Record<Severity, number> = { fail: 0, warn: 1, pass: 2 };
  results.sort((a, b) => order[a.severity] - order[b.severity]);

  return {
    status: severityToStatus(overall),
    counts,
    results,
    notes,
    missing: missingParts(ctx),
    itemStatus,
    pcie: ctx.pcie,
    power: ctx.power,
    memory: ctx.memory,
    summary: buildSummary(ctx),
    ai: aiSummary(ctx),
  };
}

export interface CandidateVerdict {
  status: CompatStatus;
  /** Issues introduced by adding the candidate (not present in the base build). */
  issues: { severity: Severity; title: string; message: string }[];
}

const resultKey = (r: CheckResult) => `${r.ruleId}|${r.severity}|${r.title}|${r.message}`;

/**
 * Evaluates what happens if each candidate is added to the build — or, with
 * `replaceItemId`, swapped in for that line item at the same quantity. Only
 * results that are new compared with the build without the candidate count,
 * so pre-existing problems do not make every candidate look incompatible.
 */
export function evaluateCandidates(
  base: BuildInput,
  candidates: AnyProduct[],
  opts: { replaceItemId?: string } = {},
): Map<string, CandidateVerdict> {
  const replaced = opts.replaceItemId ? base.items.find((i) => i.itemId === opts.replaceItemId) : undefined;
  const baseItems = replaced ? base.items.filter((i) => i !== replaced) : base.items;
  const addQty = replaced?.quantity ?? 1;
  const baseline = evaluateBuild({ ...base, items: baseItems });
  const seen = new Set(baseline.results.map(resultKey));
  const out = new Map<string, CandidateVerdict>();
  for (const product of candidates) {
    const existing = baseItems.find((i) => i.product.id === product.id);
    const items = existing
      ? baseItems.map((i) => (i === existing ? { ...i, quantity: i.quantity + addQty } : i))
      : [...baseItems, { itemId: "__candidate__", product, quantity: addQty }];
    const evaluation = evaluateBuild({ ...base, items });
    const candidateId = existing?.itemId ?? "__candidate__";
    const fresh = evaluation.results.filter((r) => !seen.has(resultKey(r)) && r.severity !== "pass" && (r.itemIds.includes(candidateId) || r.itemIds.length === 0 || r.group === "power"));
    let sev: Severity = "pass";
    for (const r of fresh) sev = worst(sev, r.severity);
    out.set(product.id, {
      status: severityToStatus(sev),
      issues: fresh.map((r) => ({ severity: r.severity, title: r.title, message: r.message })),
    });
  }
  return out;
}
