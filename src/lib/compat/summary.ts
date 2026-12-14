import type { BuildContext } from "./context";
import type { AiSummary, BuildSummary } from "./types";

export function buildSummary(ctx: BuildContext): BuildSummary {
  const cpus = ctx.cpus;
  const gpus = ctx.of("gpu");
  const drives = ctx.of("storage");
  const mem = ctx.memory;
  const power = ctx.power;
  const board = ctx.board?.product.specs;

  const storageByClass = { nvme: 0, sas: 0, sata: 0, hdd: 0 };
  for (const d of drives) {
    const tb = d.product.specs.capacityTB * d.quantity;
    if (d.product.specs.kind === "HDD") storageByClass.hdd += tb;
    else if (d.product.specs.interface === "NVMe") storageByClass.nvme += tb;
    else if (d.product.specs.interface === "SAS") storageByClass.sas += tb;
    else storageByClass.sata += tb;
  }

  const nicGbps = ctx.of("network").reduce((n, x) => n + x.product.specs.ports * x.product.specs.portSpeedGbps * x.quantity, 0);
  const nicPorts = ctx.of("network").reduce((n, x) => n + x.product.specs.ports * x.quantity, 0);
  const onboardGbps = board?.networking.reduce((n, x) => n + x.ports * x.speedGbps, 0) ?? 0;
  const onboardPorts = board?.networking.reduce((n, x) => n + x.ports, 0) ?? 0;

  let total = 0;
  let priced = 0;
  let unpriced = 0;
  let allSample = true;
  for (const i of ctx.items) {
    if (i.product.price) {
      total += i.product.price.amountUsd * i.quantity;
      priced++;
      if (!i.product.price.isSample) allSample = false;
    } else unpriced++;
  }

  const sockets = ctx.populatedSockets;
  return {
    cpuCount: ctx.cpuCount,
    cores: cpus.reduce((n, c) => n + c.product.specs.cores * c.quantity, 0),
    threads: cpus.reduce((n, c) => n + c.product.specs.threads * c.quantity, 0),
    memoryGB: mem.totalGB,
    memoryModules: mem.modules,
    memoryChannelsUsed: mem.populatedChannelsPerSocket * (mem.modules ? sockets : 0),
    memoryChannelsTotal: (mem.channelsPerSocket ?? 0) * sockets,
    memorySpeedMT: mem.effectiveSpeedMT,
    memoryBandwidthGBs: mem.peakBandwidthGBs,
    gpuCount: gpus.reduce((n, g) => n + g.quantity, 0),
    vramGB: gpus.reduce((n, g) => n + g.product.specs.memoryGB * g.quantity, 0),
    gpuBandwidthGBs: gpus.reduce((n, g) => n + g.product.specs.memoryBandwidthGBs * g.quantity, 0),
    storageTB: Math.round((storageByClass.nvme + storageByClass.sas + storageByClass.sata + storageByClass.hdd) * 100) / 100,
    storageByClass,
    driveCount: drives.reduce((n, d) => n + d.quantity, 0),
    networkGbps: nicGbps + onboardGbps,
    networkPorts: nicPorts + onboardPorts,
    powerW: power.totalW,
    recommendedPsuW: power.recommendedW,
    psuCapacityW: power.capacity.totalW,
    redundantPsu: power.capacity.redundantW !== null,
    pcieLanesUsed: ctx.pcie.lanesUsed,
    pcieLanesAvailable: ctx.pcie.lanesAvailable,
    totalPriceUsd: Math.round(total * 100) / 100,
    pricedItems: priced,
    unpricedItems: unpriced,
    allPricesSample: allSample,
  };
}

export function aiSummary(ctx: BuildContext): AiSummary {
  const gpus = ctx.of("gpu");
  const accelerators = gpus.reduce((n, g) => n + g.quantity, 0);
  const vram = gpus.reduce((n, g) => n + g.product.specs.memoryGB * g.quantity, 0);
  const largest = gpus.reduce((m, g) => Math.max(m, g.product.specs.memoryGB), 0);
  const bw = gpus.reduce((n, g) => n + g.product.specs.memoryBandwidthGBs * g.quantity, 0);
  let fp16: number | null = 0;
  let fp8: number | null = 0;
  let complete = true;
  for (const g of gpus) {
    const c = g.product.specs.compute;
    if (c.fp16TensorTflops === null) complete = false;
    else if (fp16 !== null) fp16 += c.fp16TensorTflops * g.quantity;
    if (c.fp8TensorTflops === null) complete = false;
    else if (fp8 !== null) fp8 += c.fp8TensorTflops * g.quantity;
  }
  const anyFp16 = gpus.some((g) => g.product.specs.compute.fp16TensorTflops !== null);
  const anyFp8 = gpus.some((g) => g.product.specs.compute.fp8TensorTflops !== null);

  const hostLinks = ctx.pcie.assignments
    .filter((a) => a.card.kind === "gpu")
    .map((a) => ({ label: a.card.label, slot: a.slot.label, cpu: a.slot.cpu, gen: a.linkGen, lanes: a.linkLanes, bandwidthGBs: a.bandwidthGBs }));

  const interconnects: string[] = [];
  const byModel = new Map<string, number>();
  for (const g of gpus) byModel.set(g.product.id, (byModel.get(g.product.id) ?? 0) + g.quantity);
  for (const g of gpus) {
    const m = g.product.specs.multiGpu;
    const n = byModel.get(g.product.id) ?? 0;
    if (m.interconnect && n >= 2) {
      const groups = m.maxLinked ? Math.floor(n / m.maxLinked) : 1;
      interconnects.push(`${g.product.name}: ${m.interconnect}${m.bandwidthGBs ? ` ${m.bandwidthGBs} GB/s` : ""}${m.maxLinked ? `, ${groups} group(s) of up to ${m.maxLinked}` : ""} (bridges sold separately)`);
    }
  }

  const notes: string[] = [];
  if (accelerators > 1) notes.push("VRAM is per-accelerator and is not pooled into one address space; models larger than a single GPU must be sharded.");
  if (hostLinks.some((h) => h.gen < 4 || h.lanes < 16)) notes.push("At least one GPU has a narrowed or older-generation PCIe link, which slows host↔device transfers and PCIe peer-to-peer traffic.");
  if (gpus.some((g) => g.product.specs.formFactor !== "PCIe")) notes.push("SXM/OAM modules in this build are not installable in PCIe slots and are excluded from host-link figures.");

  const weightsOnly =
    accelerators > 0
      ? {
          perGpuFp16B: Math.floor((largest * 0.9) / 2),
          perGpuFp8B: Math.floor(largest * 0.9),
          aggregateFp16B: Math.floor((vram * 0.9) / 2),
        }
      : null;

  return {
    accelerators,
    vramGB: vram,
    largestVramGB: largest,
    aggregateBandwidthGBs: bw,
    fp16DenseTflops: anyFp16 ? Math.round(fp16 ?? 0) : null,
    fp8DenseTflops: anyFp8 ? Math.round(fp8 ?? 0) : null,
    computeComplete: complete,
    hostLinks,
    totalHostBandwidthGBs: Math.round(hostLinks.reduce((n, h) => n + h.bandwidthGBs, 0)),
    interconnects,
    gpuPowerW: ctx.power.gpuW,
    systemPowerW: ctx.power.totalW,
    weightsOnly,
    notes,
  };
}
