import { ChevronRight } from "lucide-react";
import clsx from "clsx";
import type { CheckResult, Evaluation, RuleGroup } from "@/lib/compat/types";
import { RULE_GROUP_LABELS } from "@/lib/compat/types";
import { CATEGORY_BY_KEY } from "@/lib/domain/categories";
import { fmtGB, fmtGBs, fmtGbps, fmtNum, fmtTB, fmtUsd, fmtW, plural } from "@/lib/format";
import { Meter, SampleBadge, SeverityIcon, Stat, STATUS_META, StatusBadge } from "@/components/ui";

/* Presentational, hook-free components shared by the interactive builder and
   the read-only build page. They only render what the engine returned. */

export type ItemNames = Record<string, string>;

function ResultRow({ r, names }: { r: CheckResult; names: ItemNames }) {
  const items = r.itemIds.map((id) => names[id]).filter(Boolean);
  return (
    <li className="flex gap-3 px-4 py-3">
      <SeverityIcon severity={r.severity} className="size-4 mt-0.5" />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <span className="font-medium text-[13px]">{r.title}</span>
          <span className="text-[11px] text-faint">{RULE_GROUP_LABELS[r.group]}</span>
        </div>
        <p className="mt-0.5 text-[13px] text-muted leading-relaxed">{r.message}</p>
        {r.details && r.details.length > 0 && (
          <ul className="mt-1.5 space-y-0.5 text-xs text-muted list-disc pl-4 marker:text-faint">
            {r.details.map((d, i) => (
              <li key={i}>{d}</li>
            ))}
          </ul>
        )}
        {items.length > 0 && (
          <div className="mt-1.5 flex flex-wrap gap-1">
            {items.map((n, i) => (
              <span key={i} className="badge">{n}</span>
            ))}
          </div>
        )}
      </div>
    </li>
  );
}

export function CompatReport({ evaluation, names }: { evaluation: Evaluation; names: ItemNames }) {
  const issues = evaluation.results.filter((r) => r.severity !== "pass");
  const passes = evaluation.results.filter((r) => r.severity === "pass");
  const groups = new Map<RuleGroup, CheckResult[]>();
  for (const r of passes) groups.set(r.group, [...(groups.get(r.group) ?? []), r]);
  const m = STATUS_META[evaluation.status];

  return (
    <section className="card overflow-hidden" aria-labelledby="compat-heading">
      <div className={clsx("flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-line", m.soft)}>
        <div className="flex items-center gap-2">
          <h2 id="compat-heading" className="font-semibold text-[14px]">Compatibility report</h2>
          <StatusBadge status={evaluation.status} />
        </div>
        <div className="flex items-center gap-3 text-xs text-muted num">
          <span className="text-bad">{evaluation.counts.fail} incompatible</span>
          <span className="text-warn">{evaluation.counts.warn} warnings</span>
          <span className="text-ok">{evaluation.counts.pass} passed</span>
        </div>
      </div>
      {evaluation.results.length === 0 && (
        <p className="px-4 py-6 text-sm text-muted">Add parts to run the compatibility checks.</p>
      )}
      {issues.length > 0 && <ul className="divide-y divide-line">{issues.map((r, i) => <ResultRow key={`${r.ruleId}-${i}`} r={r} names={names} />)}</ul>}
      {issues.length === 0 && passes.length > 0 && (
        <p className="px-4 py-3 text-sm text-ok">No problems found. Review the notes and the passed checks below.</p>
      )}
      {evaluation.notes.length > 0 && (
        <div className="border-t border-line">
          <div className="px-4 pt-3 label">Notes</div>
          <ul className="divide-y divide-line">
            {evaluation.notes.map((n, i) => (
              <li key={i} className="flex gap-3 px-4 py-2.5">
                <SeverityIcon severity="note" className="size-4 mt-0.5" />
                <div className="min-w-0">
                  <div className="text-[13px] font-medium">{n.title}</div>
                  <p className="text-[13px] text-muted leading-relaxed">{n.message}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
      {passes.length > 0 && (
        <details className="group border-t border-line">
          <summary className="flex cursor-pointer select-none items-center gap-2 px-4 py-2.5 text-[13px] text-muted hover:text-fg list-none [&::-webkit-details-marker]:hidden">
            <ChevronRight className="size-3.5 transition-transform group-open:rotate-90" />
            {plural(passes.length, "check")} passed
          </summary>
          <div className="pb-2">
            {[...groups.entries()].map(([g, rs]) => (
              <div key={g}>
                <div className="px-4 pt-2 label">{RULE_GROUP_LABELS[g]}</div>
                <ul className="divide-y divide-line">{rs.map((r, i) => <ResultRow key={i} r={r} names={names} />)}</ul>
              </div>
            ))}
          </div>
        </details>
      )}
    </section>
  );
}

export function MissingParts({ evaluation }: { evaluation: Evaluation }) {
  if (!evaluation.missing.length) return null;
  return (
    <div className="card px-4 py-3">
      <div className="label mb-2">Still needed</div>
      <ul className="space-y-1.5">
        {evaluation.missing.map((m) => (
          <li key={m.category} className="flex gap-2 text-[13px]">
            <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-warn" />
            <span>
              <span className="font-medium">{CATEGORY_BY_KEY[m.category].builderLabel}</span>
              <span className="text-muted"> — {m.reason}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function SummaryPanel({ evaluation, totals }: { evaluation: Evaluation; totals: { priceUsd: number; pricedLines: number; unpricedLines: number; sampleOnly: boolean } }) {
  const s = evaluation.summary;
  const lanePct = s.pcieLanesAvailable ? s.pcieLanesUsed / s.pcieLanesAvailable : 0;
  const capacity = evaluation.power.capacity.totalW;
  const powerTone = capacity === 0 ? "accent" : s.powerW > capacity ? "bad" : s.powerW > capacity * 0.8 ? "warn" : "ok";
  return (
    <section className="card p-4 space-y-4" aria-label="Build summary">
      <div className="flex items-end justify-between gap-2">
        <div>
          <div className="label">Total</div>
          <div className="mt-1 text-2xl font-semibold num">{fmtUsd(totals.priceUsd)}</div>
        </div>
        <div className="text-right text-xs text-muted space-y-1">
          {totals.sampleOnly && <SampleBadge />}
          {totals.unpricedLines > 0 && <div>{plural(totals.unpricedLines, "item")} without a price</div>}
        </div>
      </div>
      {totals.sampleOnly && (
        <p className="text-[11px] leading-snug text-muted">
          Total uses sample prices for illustration. They are not live quotes.
        </p>
      )}
      <div className="grid grid-cols-2 gap-x-4 gap-y-3 border-t border-line pt-4">
        <Stat label="CPU cores" value={s.cores ? `${s.cores} / ${s.threads}` : "—"} sub={s.cpuCount ? `${plural(s.cpuCount, "socket")} populated` : undefined} />
        <Stat label="Memory" value={s.memoryGB ? fmtGB(s.memoryGB) : "—"} sub={s.memoryChannelsTotal ? `${s.memoryChannelsUsed}/${s.memoryChannelsTotal} channels${s.memorySpeedMT ? ` · ${s.memorySpeedMT} MT/s` : ""}` : undefined} tone={s.memoryChannelsTotal && s.memoryChannelsUsed < s.memoryChannelsTotal ? "warn" : undefined} />
        <Stat label="GPU memory" value={s.vramGB ? `${fmtNum(s.vramGB)} GB` : "—"} sub={s.gpuCount ? `${plural(s.gpuCount, "accelerator")} · not pooled` : undefined} />
        <Stat label="Storage" value={s.storageTB ? fmtTB(s.storageTB) : "—"} sub={s.driveCount ? plural(s.driveCount, "drive") : undefined} />
        <Stat label="Network" value={s.networkGbps ? fmtGbps(s.networkGbps) : "—"} sub={s.networkPorts ? `${plural(s.networkPorts, "port")} (add-in + onboard)` : undefined} />
        <Stat label="Memory bandwidth" value={s.memoryBandwidthGBs ? fmtGBs(s.memoryBandwidthGBs) : "—"} sub="theoretical peak" />
      </div>
      <div className="space-y-3 border-t border-line pt-4">
        <div>
          <div className="flex justify-between text-xs mb-1.5">
            <span className="text-muted">Estimated max load</span>
            <span className="num">
              {fmtW(s.powerW)} {capacity > 0 && <span className="text-muted">/ {fmtW(capacity)}</span>}
            </span>
          </div>
          <Meter value={s.powerW} max={capacity || s.recommendedPsuW || 1} tone={powerTone} label="Power load" />
          <div className="mt-1 text-[11px] text-faint">Recommended PSU capacity ≥ {fmtW(s.recommendedPsuW)}{s.redundantPsu ? " · redundant supplies" : ""}</div>
        </div>
        <div>
          <div className="flex justify-between text-xs mb-1.5">
            <span className="text-muted">PCIe slot lanes used</span>
            <span className="num">
              {s.pcieLanesUsed} / {s.pcieLanesAvailable || "—"}
            </span>
          </div>
          <Meter value={s.pcieLanesUsed} max={s.pcieLanesAvailable || 1} tone={lanePct > 0.9 ? "warn" : "accent"} label="PCIe lanes" />
        </div>
        <div>
          <div className="flex justify-between text-xs mb-1.5">
            <span className="text-muted">Memory channels populated</span>
            <span className="num">
              {s.memoryChannelsUsed} / {s.memoryChannelsTotal || "—"}
            </span>
          </div>
          <Meter value={s.memoryChannelsUsed} max={s.memoryChannelsTotal || 1} tone={s.memoryChannelsTotal && s.memoryChannelsUsed < s.memoryChannelsTotal ? "warn" : "ok"} label="Memory channels" />
        </div>
      </div>
    </section>
  );
}

export function PciePanel({ evaluation }: { evaluation: Evaluation }) {
  const p = evaluation.pcie;
  if (!p.boardPresent) return null;
  const rows = [
    ...p.assignments.map((a) => ({ slot: a.slot, card: a.card.label, link: `x${a.linkLanes} Gen${a.linkGen}`, bw: fmtGBs(a.bandwidthGBs), state: a.linkLanes < a.card.lanes || a.linkGen < a.card.gen ? "narrowed" : "ok", covers: a.covers })),
    ...p.freeSlots.map((s) => ({ slot: s, card: null as string | null, link: "", bw: "", state: "free", covers: [] as string[] })),
  ].sort((a, b) => (a.slot.position ?? 99) - (b.slot.position ?? 99) || a.slot.id.localeCompare(b.slot.id));
  const coveredBy = new Map(p.assignments.flatMap((a) => a.covers.map((c) => [c, a.card.label] as const)));
  return (
    <section className="card overflow-hidden" aria-labelledby="pcie-heading">
      <div className="flex items-center justify-between px-4 py-3 border-b border-line">
        <h2 id="pcie-heading" className="font-semibold text-[14px]">PCIe slot allocation</h2>
        <span className="text-xs text-muted">{p.layoutKnown ? "Board slot spacing documented" : "Slot spacing not documented"}</span>
      </div>
      <div className="overflow-x-auto">
        <table className="tbl">
          <thead>
            <tr>
              <th>Slot</th>
              <th>Wired to</th>
              <th>Card</th>
              <th>Link</th>
              <th className="text-right">Bandwidth / dir.</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.slot.id}>
                <td className="whitespace-nowrap">{r.slot.label}</td>
                <td className="text-muted whitespace-nowrap">{r.slot.cpu === null ? "Chipset" : `CPU${r.slot.cpu + 1}`}</td>
                <td>
                  {r.card ?? (coveredBy.has(r.slot.id) ? <span className="text-faint">Covered by {coveredBy.get(r.slot.id)}</span> : <span className="text-faint">Free</span>)}
                </td>
                <td className={clsx("num whitespace-nowrap", r.state === "narrowed" && "text-warn")}>{r.link}</td>
                <td className="num text-right whitespace-nowrap">{r.bw}</td>
              </tr>
            ))}
            {p.disabledSlots.map((d) => (
              <tr key={d.slot.id} className="opacity-60">
                <td>{d.slot.label}</td>
                <td className="text-muted">CPU{(d.slot.cpu ?? 0) + 1}</td>
                <td colSpan={3} className="text-faint">Disabled — {d.reason}</td>
              </tr>
            ))}
            {p.unplaced.map((u) => (
              <tr key={u.card.key}>
                <td className="text-bad">Not placed</td>
                <td />
                <td>{u.card.label}</td>
                <td colSpan={2} className="text-bad text-xs">{u.reason}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {p.perCpu.length > 0 && (
        <div className="flex flex-wrap gap-x-6 gap-y-1 px-4 py-2.5 border-t border-line text-xs text-muted">
          {p.perCpu.map((c) => (
            <span key={c.label} className="num">
              {c.label}: {c.lanesUsed} of {c.lanesWired} slot lanes in use
            </span>
          ))}
        </div>
      )}
    </section>
  );
}

export function PowerPanel({ evaluation, inputVoltage }: { evaluation: Evaluation; inputVoltage: number }) {
  const pw = evaluation.power;
  if (!pw.lines.length) return null;
  const cap = pw.capacity;
  return (
    <section className="card overflow-hidden" aria-labelledby="power-heading">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-line">
        <h2 id="power-heading" className="font-semibold text-[14px]">Power budget</h2>
        <span className="text-xs text-muted">at {inputVoltage} V input</span>
      </div>
      <table className="tbl">
        <tbody>
          {pw.lines.map((l, i) => (
            <tr key={i}>
              <td>{l.label}</td>
              <td className="text-xs text-faint">{l.basis}</td>
              <td className="num text-right whitespace-nowrap">{fmtW(l.watts)}</td>
            </tr>
          ))}
          <tr>
            <td className="font-medium">Estimated maximum load</td>
            <td className="text-xs text-faint">Sum of rated/typical maximums</td>
            <td className="num text-right font-medium">{fmtW(pw.totalW)}</td>
          </tr>
        </tbody>
      </table>
      <div className="px-4 py-3 border-t border-line text-[13px] space-y-1">
        <div className="flex justify-between gap-3">
          <span className="text-muted">Supply</span>
          <span className="text-right">{cap.source === "none" ? "No power supply selected" : cap.description}</span>
        </div>
        {cap.source !== "none" && (
          <div className="flex justify-between gap-3">
            <span className="text-muted">Capacity</span>
            <span className="num text-right">
              {fmtW(cap.totalW)} total{cap.redundantW !== null ? ` · ${fmtW(cap.redundantW)} with one module failed` : ""}
            </span>
          </div>
        )}
        <div className="flex justify-between gap-3">
          <span className="text-muted">Recommended</span>
          <span className="num">≥ {fmtW(pw.recommendedW)}</span>
        </div>
      </div>
    </section>
  );
}

export function MemoryPanel({ evaluation }: { evaluation: Evaluation }) {
  const m = evaluation.memory;
  if (!m.modules) return null;
  return (
    <section className="card p-4" aria-labelledby="mem-heading">
      <h2 id="mem-heading" className="font-semibold text-[14px] mb-3">Memory configuration</h2>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <Stat label="Installed" value={fmtGB(m.totalGB)} sub={`${m.modules} × ${m.types.join(" + ")}`} />
        <Stat label="Per socket" value={`${m.perSocket} DIMMs`} sub={m.channelsPerSocket ? `${m.populatedChannelsPerSocket}/${m.channelsPerSocket} channels · ${m.dpc} DPC` : undefined} tone={m.channelsPerSocket && m.populatedChannelsPerSocket < m.channelsPerSocket ? "warn" : undefined} />
        <Stat label="Effective speed" value={m.effectiveSpeedMT ? `${m.effectiveSpeedMT} MT/s` : "—"} sub={m.speedLimitedBy ? `Limited by ${m.speedLimitedBy}` : undefined} />
        <Stat label="Peak bandwidth" value={m.peakBandwidthGBs ? fmtGBs(m.peakBandwidthGBs) : "—"} sub="theoretical, all sockets" />
      </div>
    </section>
  );
}

export function AiPanel({ evaluation }: { evaluation: Evaluation }) {
  const ai = evaluation.ai;
  if (!ai.accelerators) {
    return (
      <section className="card p-4">
        <h2 className="font-semibold text-[14px]">AI infrastructure</h2>
        <p className="mt-1 text-sm text-muted">Add GPUs or accelerators to see VRAM, host connectivity and interconnect analysis.</p>
      </section>
    );
  }
  return (
    <section className="card overflow-hidden" aria-labelledby="ai-heading">
      <div className="px-4 py-3 border-b border-line">
        <h2 id="ai-heading" className="font-semibold text-[14px]">AI infrastructure</h2>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4">
        <Stat label="Accelerators" value={ai.accelerators} sub={ai.interconnects.length ? ai.interconnects.join("; ") : "PCIe only"} />
        <Stat label="GPU memory" value={`${fmtNum(ai.vramGB)} GB total`} sub={`${fmtNum(ai.largestVramGB)} GB largest single GPU`} />
        <Stat label="Aggregate GPU memory BW" value={fmtGBs(ai.aggregateBandwidthGBs)} sub="sum of per-GPU bandwidth" />
        <Stat label="Dense FP16 / FP8" value={ai.fp16DenseTflops ? `${fmtNum(ai.fp16DenseTflops)} / ${ai.fp8DenseTflops ? fmtNum(ai.fp8DenseTflops) : "—"} TF` : "—"} sub={ai.computeComplete ? "vendor figures, no sparsity" : "some figures not published"} />
        <Stat label="Host PCIe bandwidth" value={fmtGBs(ai.totalHostBandwidthGBs)} sub="sum of GPU links, per direction" />
        <Stat label="GPU power" value={fmtW(ai.gpuPowerW)} sub={`${fmtW(ai.systemPowerW)} system estimate`} />
        {ai.weightsOnly && (
          <Stat label="Weights-only capacity" value={`~${fmtNum(ai.weightsOnly.perGpuFp16B)}B / ${fmtNum(ai.weightsOnly.perGpuFp8B)}B`} sub="params per GPU at FP16 / FP8" />
        )}
        {ai.weightsOnly && <Stat label="Across all GPUs" value={`~${fmtNum(ai.weightsOnly.aggregateFp16B)}B FP16`} sub="only when sharded (TP/PP)" />}
      </div>
      {ai.hostLinks.length > 0 && (
        <div className="border-t border-line overflow-x-auto">
          <table className="tbl">
            <thead>
              <tr>
                <th>Accelerator</th>
                <th>Slot</th>
                <th>CPU</th>
                <th>Link</th>
                <th className="text-right">Bandwidth / dir.</th>
              </tr>
            </thead>
            <tbody>
              {ai.hostLinks.map((l, i) => (
                <tr key={i}>
                  <td>{l.label}</td>
                  <td className="text-muted">{l.slot}</td>
                  <td className="text-muted">{l.cpu === null ? "Chipset" : `CPU${l.cpu + 1}`}</td>
                  <td className="num">x{l.lanes} Gen{l.gen}</td>
                  <td className="num text-right">{fmtGBs(l.bandwidthGBs)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {ai.notes.length > 0 && (
        <ul className="border-t border-line px-4 py-3 space-y-1.5 text-[13px] text-muted">
          {ai.notes.map((n, i) => (
            <li key={i} className="flex gap-2">
              <SeverityIcon severity="note" className="size-3.5 mt-0.5" />
              {n}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
