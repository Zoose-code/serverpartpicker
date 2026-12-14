import type { BuildContext } from "./context";
import type { PowerEstimate, PowerLine, PsuCapacity } from "./types";
import type { MemorySpecs, StorageSpecs, NetworkSpecs, AccessorySpecs } from "@/lib/domain/specs";

/**
 * Power model. Component ratings (TDP / board power / published drive power)
 * are used where available; everything else uses conservative per-class
 * estimates, and every line says which basis was used.
 */

export function memoryModuleWatts(s: MemorySpecs): number {
  // Rough per-module load estimates: DIMM power scales with DRAM device count.
  const perGb = s.generation === "DDR5" ? 0.1 : 0.08;
  const base = s.moduleType === "UDIMM" || s.moduleType === "SODIMM" ? 3 : 4;
  return Math.round((base + perGb * s.capacityGB) * 10) / 10;
}

export function storageWatts(s: StorageSpecs): { watts: number; basis: string } {
  if (s.powerActiveW) return { watts: s.powerActiveW, basis: "published active power" };
  if (s.kind === "HDD") return { watts: 9.5, basis: "estimate: 3.5\" 7200 rpm HDD (spin-up surge is higher)" };
  if (s.interface === "SATA") return { watts: 4, basis: "estimate: SATA SSD" };
  if (s.interface === "SAS") return { watts: 9, basis: "estimate: SAS SSD" };
  if (s.formFactor.startsWith("M.2")) return { watts: 8, basis: "estimate: M.2 NVMe SSD" };
  return { watts: s.pcieGen === 5 ? 25 : 20, basis: "estimate: enterprise NVMe SSD (U.2/U.3/EDSFF class)" };
}

export function nicWatts(s: NetworkSpecs): { watts: number; basis: string } {
  if (s.maxPowerW) return { watts: s.maxPowerW, basis: "published max power" };
  const w = s.portSpeedGbps >= 200 ? 30 : s.portSpeedGbps >= 100 ? 25 : s.portSpeedGbps >= 25 ? 15 : 10;
  return { watts: w, basis: "estimate by port speed (transceivers add more)" };
}

export function accessoryWatts(s: AccessorySpecs): { watts: number; basis: string } {
  if (s.kind === "Network switch" || s.kind === "Rack") return { watts: 0, basis: "external to the server" };
  if (s.maxPowerW) return { watts: s.maxPowerW, basis: "published max power" };
  const table: Partial<Record<AccessorySpecs["kind"], number>> = {
    "RAID controller": 25,
    HBA: 15,
    "SAS expander": 15,
    "BMC module": 5,
    "NVMe adapter": 5,
    "PCIe riser": 0,
  };
  return { watts: table[s.kind] ?? 5, basis: "estimate by card class" };
}

export function outputAt(table: { minV: number; maxV: number; watts: number }[], rated: number, volts: number): number {
  if (table.length === 0) return rated;
  const band = table.find((b) => volts >= b.minV && volts <= b.maxV);
  return band ? band.watts : 0;
}

export function psuCapacity(ctx: BuildContext): PsuCapacity {
  const v = ctx.inputVoltage;
  const psus = ctx.of("psu");
  const included = ctx.chassis?.product.specs.psu.included ?? null;
  const unsupportedInput: string[] = [];

  if (psus.length === 0 && included) {
    const per = outputAt(included.outputByInput, included.wattage, v);
    if (per === 0) unsupportedInput.push(`${included.model} (chassis-included)`);
    return {
      totalW: per * included.count,
      redundantW: included.count >= 2 ? per * (included.count - 1) : null,
      modules: included.count,
      source: "chassis-included",
      description: `${included.count}× ${included.model} included with chassis, ${per} W each at ${v} V`,
      unsupportedInput,
    };
  }
  if (psus.length === 0) {
    return { totalW: 0, redundantW: null, modules: 0, source: "none", description: "No power supply", unsupportedInput };
  }

  let total = 0;
  let modules = 0;
  let maxPer = 0;
  let allRedundantModules = true;
  for (const p of psus) {
    const per = outputAt(p.product.specs.outputByInput, p.product.specs.wattage, v);
    if (per === 0) unsupportedInput.push(p.product.name);
    total += per * p.quantity;
    modules += p.quantity;
    maxPer = Math.max(maxPer, per);
    if (p.product.specs.formFactor !== "Redundant module") allRedundantModules = false;
  }
  const redundant = allRedundantModules && modules >= 2;
  return {
    totalW: total,
    redundantW: redundant ? total - maxPer : null,
    modules,
    source: "psu",
    description: psus.map((p) => `${p.quantity}× ${p.product.name}`).join(", ") + ` at ${v} V input`,
    unsupportedInput,
  };
}

export function estimatePower(ctx: BuildContext): PowerEstimate {
  const lines: PowerLine[] = [];
  let cpuW = 0;
  let gpuW = 0;

  for (const c of ctx.of("cpu")) {
    const w = c.product.specs.tdpW * c.quantity;
    cpuW += w;
    lines.push({ label: `${c.quantity}× ${c.product.name}`, itemId: c.itemId, category: "cpu", watts: w, basis: "TDP" });
  }
  for (const g of ctx.of("gpu")) {
    const w = g.product.specs.boardPowerW * g.quantity;
    gpuW += w;
    lines.push({ label: `${g.quantity}× ${g.product.name}`, itemId: g.itemId, category: "gpu", watts: w, basis: "total board power" });
  }
  for (const m of ctx.of("memory")) {
    const per = memoryModuleWatts(m.product.specs);
    lines.push({ label: `${m.quantity}× ${m.product.name}`, itemId: m.itemId, category: "memory", watts: Math.round(per * m.quantity), basis: `estimate: ~${per} W per module` });
  }
  for (const s of ctx.of("storage")) {
    const { watts, basis } = storageWatts(s.product.specs);
    lines.push({ label: `${s.quantity}× ${s.product.name}`, itemId: s.itemId, category: "storage", watts: Math.round(watts * s.quantity), basis });
  }
  for (const n of ctx.of("network")) {
    const { watts, basis } = nicWatts(n.product.specs);
    lines.push({ label: `${n.quantity}× ${n.product.name}`, itemId: n.itemId, category: "network", watts: Math.round(watts * n.quantity), basis });
  }
  for (const a of ctx.of("accessory")) {
    const { watts, basis } = accessoryWatts(a.product.specs);
    if (watts > 0) lines.push({ label: `${a.quantity}× ${a.product.name}`, itemId: a.itemId, category: "accessory", watts: Math.round(watts * a.quantity), basis });
  }
  for (const f of ctx.of("cooler").filter((c) => c.product.specs.type === "Fan")) {
    lines.push({ label: `${f.quantity}× ${f.product.name}`, itemId: f.itemId, category: "cooler", watts: 2 * f.quantity, basis: "estimate: ~2 W per fan" });
  }
  const board = ctx.board;
  if (board) {
    const w = board.product.specs.sockets === 2 ? 60 : 40;
    lines.push({ label: board.product.name, itemId: board.itemId, category: "motherboard", watts: w, basis: "estimate: chipset, BMC, onboard NICs and VRM losses" });
  }
  const chassis = ctx.chassis?.product.specs;
  if (chassis && !chassis.bladeOnly) {
    const fanW = chassis.type === "Tower" ? 15 : chassis.type === "GPU server" ? 80 : chassis.type === "1U" || chassis.type === "2U" ? 50 : 40;
    lines.push({ label: "Chassis fans", itemId: ctx.chassis!.itemId, category: "chassis", watts: fanW, basis: "estimate: chassis fan wall at typical load" });
  }

  const totalW = Math.round(lines.reduce((n, l) => n + l.watts, 0));
  const recommendedW = totalW > 0 ? Math.ceil((totalW * 1.25) / 50) * 50 : 0;
  return { lines, totalW, cpuW, gpuW, recommendedW, capacity: psuCapacity(ctx) };
}
