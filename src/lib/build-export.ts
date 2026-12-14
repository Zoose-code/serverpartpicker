import { keySpecs } from "@/lib/catalog/columns";
import { CATEGORY_BY_KEY } from "@/lib/domain/categories";
import type { BuildView } from "@/lib/server/builds";
import { USE_CASE_LABELS } from "@/lib/server/build-labels";
import { fmtGB, fmtGBs, fmtTB, fmtUsd, fmtW } from "@/lib/format";

const STATUS_TEXT = { compatible: "Compatible", warning: "Warning", incompatible: "Incompatible" } as const;
const SEVERITY_TEXT = { fail: "INCOMPATIBLE", warn: "WARNING", pass: "OK" } as const;

/**
 * Plain-text (Markdown) summary of a build, for pasting into a chat, an
 * email or a forum post where a localhost link would not open. Everything
 * here comes from the stored build and the engine's evaluation; nothing is
 * added by hand.
 */
export function buildToMarkdown(build: BuildView, url?: string): string {
  const ev = build.evaluation;
  const s = ev.summary;
  const names = new Map(build.items.map((i) => [i.id, i.product.name]));
  const out: string[] = [];

  out.push(`# ${build.name}`);
  out.push("");
  out.push(`Server build from ServerPartPicker. Use case: ${USE_CASE_LABELS[build.useCase]}. Facility input: ${build.inputVoltage} V.`);
  out.push(`Compatibility verdict: **${STATUS_TEXT[ev.status]}** (${ev.counts.fail} incompatible, ${ev.counts.warn} warnings, ${ev.counts.pass} checks passed).`);
  if (build.description) out.push("", build.description);
  if (url) out.push("", `Link (only opens on the computer running the site): ${url}`);

  out.push("", "## Parts", "");
  if (!build.items.length) out.push("No parts yet.");
  for (const item of build.items) {
    const p = item.product;
    const cat = CATEGORY_BY_KEY[p.category].singular;
    const qty = item.quantity > 1 ? `${item.quantity}× ` : "";
    const pn = p.partNumber ? ` (part no. ${p.partNumber})` : "";
    const specs = keySpecs(p);
    const price = p.price ? ` — ${fmtUsd(p.price.amountUsd * item.quantity)}${p.price.isSample ? " (sample price)" : ""}` : "";
    out.push(`- **${cat}:** ${qty}${p.name}${pn}${specs ? ` — ${specs}` : ""}${price}`);
  }

  out.push("", "## Totals", "");
  if (s.cpuCount) out.push(`- CPUs: ${s.cpuCount} (${s.cores} cores / ${s.threads} threads)`);
  if (s.memoryGB) {
    const speed = s.memorySpeedMT ? ` at ${s.memorySpeedMT} MT/s` : "";
    out.push(`- Memory: ${fmtGB(s.memoryGB)} in ${s.memoryModules} modules, ${s.memoryChannelsUsed}/${s.memoryChannelsTotal} channels populated${speed}`);
  }
  if (s.gpuCount) {
    out.push(`- GPUs: ${s.gpuCount}, ${fmtGB(s.vramGB)} VRAM in total (separate per GPU, not one pooled memory space)`);
  }
  if (s.driveCount) out.push(`- Storage: ${fmtTB(s.storageTB)} raw across ${s.driveCount} drives`);
  out.push(`- Estimated load: ${fmtW(s.powerW)}; recommended PSU capacity ${fmtW(s.recommendedPsuW)}; installed ${fmtW(s.psuCapacityW)}${s.redundantPsu ? " (redundant)" : ""}`);
  if (s.pcieLanesAvailable) out.push(`- PCIe lanes: ${s.pcieLanesUsed} used of ${s.pcieLanesAvailable}`);
  if (build.totals.pricedLines) {
    const label = build.totals.sampleOnly ? " (SAMPLE prices, not live quotes)" : "";
    const unpriced = build.totals.unpricedLines ? `, ${build.totals.unpricedLines} item(s) unpriced` : "";
    out.push(`- Total: ${fmtUsd(build.totals.priceUsd)}${label}${unpriced}`);
  }

  if (ev.pcie.assignments.length || ev.pcie.unplaced.length) {
    out.push("", "## PCIe placement", "");
    for (const a of ev.pcie.assignments) {
      out.push(`- ${a.card.label} → ${a.slot.label}: PCIe ${a.linkGen}.0 x${a.linkLanes} (~${fmtGBs(a.bandwidthGBs)})`);
    }
    for (const u of ev.pcie.unplaced) out.push(`- ${u.card.label}: NOT PLACED — ${u.reason}`);
  }

  const problems = ev.results.filter((r) => r.severity !== "pass");
  out.push("", "## Compatibility issues", "");
  if (!problems.length) out.push("None: every check passed.");
  for (const r of [...problems].sort((a, b) => (a.severity === b.severity ? 0 : a.severity === "fail" ? -1 : 1))) {
    const parts = r.itemIds.map((id) => names.get(id)).filter(Boolean);
    out.push(`- **${SEVERITY_TEXT[r.severity]}: ${r.title}** — ${r.message}${parts.length ? ` (parts: ${parts.join(", ")})` : ""}`);
    for (const d of r.details ?? []) out.push(`  - ${d}`);
  }

  if (ev.missing.length) {
    out.push("", "## Still missing", "");
    for (const m of ev.missing) out.push(`- ${CATEGORY_BY_KEY[m.category].singular}: ${m.reason}`);
  }

  if (ev.notes.length) {
    out.push("", "## Notes", "");
    for (const n of ev.notes) out.push(`- ${n.title}: ${n.message}`);
  }

  out.push(
    "",
    "---",
    "Prices marked as sample are placeholder data, not real quotes. Specifications come from manufacturer documentation as entered in ServerPartPicker; check the vendor's documentation before buying.",
  );
  return out.join("\n");
}
