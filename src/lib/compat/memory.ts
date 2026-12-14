import type { BuildContext } from "./context";
import type { MemoryConfig } from "./types";

/**
 * Derives how the selected DIMMs map onto sockets and channels, and what
 * speed they will actually run at given the CPU, board and population.
 */
export function computeMemoryConfig(ctx: BuildContext): MemoryConfig {
  const mods = ctx.of("memory");
  const modules = mods.reduce((n, i) => n + i.quantity, 0);
  const totalGB = mods.reduce((n, i) => n + i.quantity * i.product.specs.capacityGB, 0);
  const board = ctx.board?.product.specs;
  const cpu = ctx.cpu?.product.specs;
  const sockets = Math.max(1, ctx.populatedSockets);
  const perSocket = modules / sockets;

  const channelCandidates = [cpu?.memory.channels, board?.memory.channelsPerSocket].filter(
    (v): v is number => typeof v === "number",
  );
  const channelsPerSocket = channelCandidates.length ? Math.min(...channelCandidates) : null;
  const populated = channelsPerSocket
    ? Math.min(Math.floor(perSocket), channelsPerSocket)
    : Math.floor(perSocket);
  const dpc = channelsPerSocket && perSocket > channelsPerSocket ? Math.ceil(perSocket / channelsPerSocket) : 1;

  // Effective speed = the slowest of module rating, CPU limit and board limit at this DPC.
  const limits: { mt: number; by: string }[] = [];
  if (mods.length) {
    const slowest = mods.reduce((a, b) => (a.product.specs.speedMT <= b.product.specs.speedMT ? a : b));
    limits.push({ mt: slowest.product.specs.speedMT, by: `module rating (${slowest.product.name})` });
  }
  const isMrdimm = mods.some((m) => m.product.specs.moduleType === "MRDIMM");
  if (cpu) {
    const cpuMax = isMrdimm && cpu.memory.mrdimmSpeedMT ? cpu.memory.mrdimmSpeedMT : cpu.memory.maxSpeedMT;
    limits.push({ mt: cpuMax, by: `CPU memory controller (${ctx.cpu!.product.name})` });
  }
  if (board && mods.length) {
    const moduleType = mods[0].product.specs.moduleType;
    const entry = boardSpeedFor(board.memory.speeds, cpu?.family ?? null, dpc, moduleType);
    if (entry) limits.push({ mt: entry.maxMT, by: `board rating at ${dpc}DPC${entry.note ? ` (${entry.note})` : ""}` });
  }
  const limit = limits.length ? limits.reduce((a, b) => (a.mt <= b.mt ? a : b)) : null;
  const effectiveSpeedMT = mods.length && limit ? limit.mt : null;

  const peakBandwidthGBs =
    effectiveSpeedMT && populated > 0 ? Math.round((populated * sockets * effectiveSpeedMT * 8) / 1000) : null;

  return {
    modules,
    totalGB,
    generation: mods[0]?.product.specs.generation ?? null,
    types: [...new Set(mods.map((m) => m.product.specs.moduleType))],
    sockets,
    perSocket,
    channelsPerSocket,
    populatedChannelsPerSocket: populated,
    dpc,
    effectiveSpeedMT,
    speedLimitedBy: limit?.by ?? null,
    peakBandwidthGBs,
  };
}

type SpeedEntry = { families: string[] | null; types: string[] | null; dpc: number; maxMT: number; note: string | null };

export function boardSpeedFor(speeds: SpeedEntry[], family: string | null, dpc: number, moduleType: string): SpeedEntry | null {
  const forType = speeds.filter((s) => s.dpc === dpc && (s.types === null || s.types.includes(moduleType)));
  const typed = forType.filter((s) => s.types !== null);
  const atDpc = typed.length ? typed : forType;
  const specific = family ? atDpc.filter((s) => s.families?.includes(family)) : [];
  if (specific.length) return specific.reduce((a, b) => (a.maxMT <= b.maxMT ? a : b));
  const generic = atDpc.filter((s) => s.families === null);
  if (generic.length) return generic.reduce((a, b) => (a.maxMT <= b.maxMT ? a : b));
  return null;
}
