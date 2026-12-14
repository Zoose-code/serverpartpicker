import { MODULE_TYPE_LABELS, type MemoryGeneration, type ModuleType } from "@/lib/domain/enums";
import { defineRule } from "../rule";
import { fmtGB, plural } from "../context";

const REGISTERED: ModuleType[] = ["RDIMM", "LRDIMM", "3DS-RDIMM", "3DS-LRDIMM", "MRDIMM"];

/** Explains why a module type cannot be used on a platform that lists `supported`. */
export function moduleTypeReason(module: ModuleType, supported: ModuleType[], gen: MemoryGeneration): string {
  const supportsRegistered = supported.some((t) => REGISTERED.includes(t));
  const unbufferedOnly = supported.every((t) => t === "UDIMM" || t === "SODIMM");
  if (module === "SODIMM") return "SO-DIMMs are a smaller physical form factor and do not fit full-size DIMM slots.";
  if (module === "UDIMM" && supportsRegistered) {
    return gen === "DDR5"
      ? "DDR5 UDIMMs and RDIMMs are not interchangeable: they are keyed differently, take different PMIC input voltages (5 V vs 12 V), and UDIMMs lack the registering clock driver (RCD) this registered-memory platform requires."
      : "Unbuffered DIMMs lack the register (RCD) that this registered-memory platform requires; UDIMM and RDIMM cannot be substituted for each other.";
  }
  if (REGISTERED.includes(module) && unbufferedOnly) {
    return gen === "DDR5"
      ? "This platform supports unbuffered (UDIMM) memory only. DDR5 registered modules are keyed differently and need a 12 V PMIC supply and a memory controller that drives registered DIMMs."
      : "This platform supports unbuffered (UDIMM) memory only; registered modules need a memory controller that supports registered DIMMs.";
  }
  if (module === "LRDIMM" || module === "3DS-LRDIMM")
    return "LRDIMMs add data buffers and present a different electrical load from RDIMMs; the platform does not list LRDIMM support.";
  if (module === "3DS-RDIMM") return "3DS (TSV-stacked) modules expose additional logical ranks that require explicit platform support, which is not listed.";
  if (module === "MRDIMM")
    return "MRDIMMs (multiplexed-rank DIMMs) need a memory controller with MRDIMM mode (currently Intel Xeon 6 platforms); this platform does not list MRDIMM support.";
  return `${MODULE_TYPE_LABELS[module]} is not in the platform's supported module list (${supported.join(", ")}).`;
}

export const memoryTypeRule = defineRule({
  id: "memory.type",
  group: "memory",
  title: "Memory generation and module type",
  description:
    "Checks DDR generation (DDR4 vs DDR5 are keyed differently) and module type (UDIMM, RDIMM, LRDIMM, 3DS RDIMM, MRDIMM) against both the motherboard and the CPU memory controller. Different module types are never assumed to be interchangeable.",
  run(ctx, out) {
    const board = ctx.board;
    const cpu = ctx.cpu;
    for (const m of ctx.of("memory")) {
      const s = m.product.specs;
      let ok = true;
      if (board) {
        const b = board.product.specs.memory;
        if (b.generation !== s.generation) {
          ok = false;
          out.fail(
            "Wrong memory generation",
            `${m.product.name} is ${s.generation}, but ${board.product.name} uses ${b.generation}. ${s.generation} and ${b.generation} DIMMs are keyed differently and cannot be inserted.`,
            [m.itemId, board.itemId],
          );
        } else if (!b.types.includes(s.moduleType)) {
          ok = false;
          out.fail(
            `${s.moduleType} not supported by board`,
            `${board.product.name} supports ${b.types.join(", ")}. ${moduleTypeReason(s.moduleType, b.types, s.generation)}`,
            [m.itemId, board.itemId],
          );
        }
      }
      if (cpu) {
        const c = cpu.product.specs.memory;
        if (c.generation !== s.generation) {
          ok = false;
          out.fail(
            "CPU memory controller generation mismatch",
            `${cpu.product.name} supports ${c.generation} only; ${m.product.name} is ${s.generation}.`,
            [m.itemId, cpu.itemId],
          );
        } else if (!c.types.includes(s.moduleType)) {
          ok = false;
          out.fail(
            `${s.moduleType} not supported by CPU`,
            `${cpu.product.name} supports ${c.types.join(", ")}. ${moduleTypeReason(s.moduleType, c.types, s.generation)}`,
            [m.itemId, cpu.itemId],
          );
        }
      }
      if (ok && (board || cpu)) {
        out.pass("Memory type supported", `${s.generation} ${MODULE_TYPE_LABELS[s.moduleType]} is supported by the ${[board ? "board" : null, cpu ? "CPU" : null].filter(Boolean).join(" and ")}.`, [m.itemId]);
      }
    }
  },
});

export const memoryMixingRule = defineRule({
  id: "memory.mixing",
  group: "memory",
  title: "Mixed memory modules",
  description:
    "Mixing module types (e.g. RDIMM with LRDIMM or 3DS RDIMM) is not supported. Mixed capacities, ranks, DRAM organisation (x4/x8) or speeds are flagged as warnings because most server platforms require identical DIMMs across channels.",
  run(ctx, out) {
    const mods = ctx.of("memory");
    if (mods.length < 2) return;
    const ids = mods.map((m) => m.itemId);
    const types = new Set(mods.map((m) => m.product.specs.moduleType));
    const gens = new Set(mods.map((m) => m.product.specs.generation));
    if (gens.size > 1) {
      out.fail("Mixed DDR generations", "DDR4 and DDR5 modules cannot be used together.", ids);
      return;
    }
    if (types.size > 1) {
      out.fail(
        "Mixed module types",
        `The build mixes ${[...types].join(" and ")}. Server memory controllers support one module type per system; RDIMM, LRDIMM, 3DS and MRDIMM modules cannot be combined.`,
        ids,
      );
      return;
    }
    const issues: string[] = [];
    const caps = new Set(mods.map((m) => m.product.specs.capacityGB));
    const ranks = new Set(mods.map((m) => m.product.specs.rankLabel));
    const orgs = new Set(mods.map((m) => m.product.specs.organization).filter(Boolean));
    const speeds = new Set(mods.map((m) => m.product.specs.speedMT));
    if (caps.size > 1) issues.push(`capacities differ (${[...caps].map((c) => `${c} GB`).join(", ")})`);
    if (ranks.size > 1) issues.push(`rank configurations differ (${[...ranks].join(", ")})`);
    if (orgs.size > 1) issues.push(`DRAM organisation differs (${[...orgs].join(", ")}) — x4 and x8 modules use different ECC layouts`);
    if (speeds.size > 1) issues.push(`speeds differ; all modules run at the slowest (${Math.min(...speeds)} MT/s)`);
    if (issues.length) {
      out.warn(
        "Non-identical DIMMs",
        "Most server platforms require identical DIMMs in every populated channel for balanced interleaving. Mixed configurations may be unsupported or run at reduced speed — check the board's memory population guide.",
        ids,
        issues,
      );
    } else {
      out.pass("Matched DIMMs", "All modules share the same type, capacity, rank and speed.", ids);
    }
  },
});

export const memoryEccRule = defineRule({
  id: "memory.ecc",
  group: "memory",
  title: "ECC support",
  description:
    "Registered server platforms require ECC. Workstation/entry platforms that accept unbuffered memory may run non-ECC modules (flagged) or may silently disable ECC when the chipset or CPU lacks support.",
  run(ctx, out) {
    const board = ctx.board;
    const cpu = ctx.cpu;
    for (const m of ctx.of("memory")) {
      const s = m.product.specs;
      const ids = [m.itemId];
      if (board) {
        const ecc = board.product.specs.memory.ecc;
        if (ecc === "required" && !s.ecc) {
          out.fail("ECC memory required", `${board.product.name} requires ECC memory; ${m.product.name} is non-ECC.`, [...ids, board.itemId]);
          continue;
        }
        if (ecc === "unsupported" && s.ecc) {
          out.warn("ECC will not be active", `${board.product.name} (${board.product.specs.chipset ?? "chipset"}) does not support ECC. ${m.product.name} will work but without error correction.`, [...ids, board.itemId]);
          continue;
        }
        if (ecc === "supported" && !s.ecc) {
          out.warn("Non-ECC memory in a server", `${m.product.name} has no ECC. ${board.product.name} supports ECC UDIMMs — recommended for servers to detect and correct memory errors.`, [...ids, board.itemId]);
          continue;
        }
      }
      if (cpu && s.ecc && cpu.product.specs.memory.ecc === "unsupported") {
        out.warn("CPU does not support ECC", `${cpu.product.name} does not support ECC; ECC on ${m.product.name} will be inactive.`, [...ids, cpu.itemId]);
        continue;
      }
      if (s.ecc) out.pass("ECC active", `${m.product.name} provides ECC protection.`, ids);
    }
  },
});

export const memoryCapacityRule = defineRule({
  id: "memory.capacity",
  group: "memory",
  title: "Memory capacity limits",
  description:
    "Checks total installed memory against the board's maximum and the CPU's per-socket maximum, and each module's capacity against the board's largest supported module of that type.",
  run(ctx, out) {
    const mods = ctx.of("memory");
    if (!mods.length) return;
    const total = ctx.memory.totalGB;
    const ids = mods.map((m) => m.itemId);
    let ok = true;
    const board = ctx.board;
    if (board) {
      const b = board.product.specs.memory;
      if (b.maxCapacityGB !== null && total > b.maxCapacityGB) {
        ok = false;
        out.fail("Exceeds board memory capacity", `${fmtGB(total)} installed, but ${board.product.name} supports up to ${fmtGB(b.maxCapacityGB)}.`, [...ids, board.itemId]);
      }
      for (const m of mods) {
        const limit = b.maxModuleGB.find((x) => x.type === m.product.specs.moduleType);
        if (limit && m.product.specs.capacityGB > limit.gb) {
          ok = false;
          out.fail(
            "Module larger than supported",
            `${m.product.name} is ${m.product.specs.capacityGB} GB, but ${board.product.name} supports ${m.product.specs.moduleType} modules up to ${limit.gb} GB.`,
            [m.itemId, board.itemId],
          );
        }
      }
    }
    const cpu = ctx.cpu;
    if (cpu && cpu.product.specs.memory.maxCapacityGB === null) {
      out.warn("CPU memory limit not published", `The maximum memory capacity of ${cpu.product.name} is not in our data; ${fmtGB(total)} could not be checked against the memory controller limit.`, [...ids, cpu.itemId]);
    } else if (cpu) {
      const sockets = Math.max(1, Math.min(ctx.cpuCount, board?.product.specs.sockets ?? ctx.cpuCount));
      const cpuMax = cpu.product.specs.memory.maxCapacityGB! * sockets;
      if (total > cpuMax) {
        ok = false;
        out.fail("Exceeds CPU memory capacity", `${fmtGB(total)} installed, but ${plural(sockets, "×")} ${cpu.product.name} supports ${fmtGB(cpuMax)} in total.`, [...ids, cpu.itemId]);
      }
    }
    if (ok && (board || cpu)) out.pass("Capacity within limits", `${fmtGB(total)} installed is within the platform's supported capacity.`, ids);
  },
});

export const memoryPopulationRule = defineRule({
  id: "memory.population",
  group: "memory",
  title: "DIMM slots, channels and population",
  description:
    "Checks DIMM count against usable slots (slots of an empty socket are unusable), then evaluates channel population per socket: fewer DIMMs than channels reduces bandwidth proportionally, uneven counts unbalance interleaving, and 2 DIMMs per channel lowers memory speed.",
  run(ctx, out) {
    const mods = ctx.of("memory");
    if (!mods.length) return;
    const ids = mods.map((m) => m.itemId);
    const mem = ctx.memory;
    const board = ctx.board;
    if (board) {
      const b = board.product.specs;
      const usableSlots = Math.round((b.memory.slots / b.sockets) * ctx.populatedSockets);
      if (mem.modules > usableSlots) {
        out.fail(
          "Not enough DIMM slots",
          `${mem.modules} modules selected, but ${board.product.name} has ${usableSlots} usable DIMM slots${usableSlots < b.memory.slots ? ` (${b.memory.slots} total; slots of the empty socket cannot be used)` : ""}.`,
          [...ids, board.itemId],
        );
        return;
      }
      const cpu = ctx.cpu?.product.specs;
      if (cpu && b.memory.channelsPerSocket < cpu.memory.channels) {
        out.warn(
          "Board wires fewer channels than the CPU supports",
          `${ctx.cpu!.product.name} has ${cpu.memory.channels} memory channels per socket, but ${board.product.name} only wires ${b.memory.channelsPerSocket}. Maximum memory bandwidth is limited to ${Math.round((b.memory.channelsPerSocket / cpu.memory.channels) * 100)}% of the CPU's capability.`,
          [board.itemId, ctx.cpu!.itemId],
        );
      }
    }
    const ch = mem.channelsPerSocket;
    if (!ch) return;
    const per = mem.perSocket;
    const sockets = mem.sockets;
    if (board) {
      const maxPerSocket = ch * board.product.specs.memory.dimmsPerChannel;
      if (Math.ceil(per) > maxPerSocket) {
        out.fail(
          "More DIMMs than usable channels",
          `With ${ctx.cpu ? ctx.cpu.product.name : "this CPU"}, only ${ch} memory channels per socket are active at ${board.product.specs.memory.dimmsPerChannel} DIMM(s) per channel, so at most ${maxPerSocket * sockets} DIMMs are usable. ${mem.modules} were selected; slots wired to inactive channels will not be detected.`,
          [...ids, board.itemId],
        );
        return;
      }
    }
    if (!Number.isInteger(per)) return; // reported by the NUMA rule
    if (per < ch) {
      out.warn(
        "Not all memory channels populated",
        `${plural(per, "DIMM")} per socket populate ${per} of ${ch} channels. Peak memory bandwidth is about ${Math.round((per / ch) * 100)}% of what ${ch} populated channels would deliver. Populate one DIMM per channel (${ch * sockets} total) for full bandwidth.`,
        ids,
      );
    } else if (per === ch) {
      out.pass("All channels populated", `${plural(per, "DIMM")} per socket — one per channel across all ${ch} channels (balanced, full bandwidth).`, ids);
    } else if (board && board.product.specs.memory.dimmsPerChannel >= 2) {
      if (per === ch * 2) {
        out.warn(
          "Two DIMMs per channel",
          `${plural(per, "DIMM")} per socket run at 2DPC. Capacity doubles, but memory speed is reduced (see the memory speed check) and bandwidth does not increase.`,
          ids,
        );
      } else {
        out.warn(
          "Unbalanced 2DPC population",
          `${per} DIMMs per socket across ${ch} channels leaves some channels with 2 DIMMs and others with 1. Unbalanced channels reduce interleaving efficiency and still incur the 2DPC speed penalty. Use ${ch} or ${ch * 2} per socket.`,
          ids,
        );
      }
    }
  },
});

export const memorySpeedRule = defineRule({
  id: "memory.speed",
  group: "memory",
  title: "Effective memory speed",
  description:
    "Determines the speed memory will actually run at: the minimum of the module rating, the CPU memory controller limit, and the board's rated speed for the CPU family and DIMMs-per-channel. Warns when 2DPC or the platform forces a significant downclock.",
  run(ctx, out) {
    const mods = ctx.of("memory");
    if (!mods.length || (!ctx.cpu && !ctx.board)) return;
    const mem = ctx.memory;
    if (!mem.effectiveSpeedMT) return;
    const ids = mods.map((m) => m.itemId);
    const fastest = Math.max(...mods.map((m) => m.product.specs.speedMT));
    const bw = mem.peakBandwidthGBs ? ` Theoretical peak bandwidth ≈ ${mem.peakBandwidthGBs} GB/s.` : "";
    if (mem.dpc > 1 && mem.effectiveSpeedMT < fastest) {
      out.warn(
        "2DPC lowers memory speed",
        `Memory will run at ${mem.effectiveSpeedMT} MT/s (limited by ${mem.speedLimitedBy}) instead of the modules' ${fastest} MT/s rating.${bw}`,
        ids,
      );
    } else if (mem.effectiveSpeedMT < fastest) {
      out.pass("Memory downclocked to platform limit", `Modules are rated ${fastest} MT/s and will run at ${mem.effectiveSpeedMT} MT/s, limited by ${mem.speedLimitedBy}. This is normal and safe.${bw}`, ids);
    } else {
      const cpuMax = ctx.cpu?.product.specs.memory.maxSpeedMT;
      const slower = cpuMax && cpuMax > mem.effectiveSpeedMT;
      out.pass(
        "Memory speed",
        `Memory runs at ${mem.effectiveSpeedMT} MT/s.${slower ? ` The CPU supports up to ${cpuMax} MT/s; faster modules would add bandwidth.` : ""}${bw}`,
        ids,
      );
    }
  },
});

export const memoryRules = [memoryTypeRule, memoryMixingRule, memoryEccRule, memoryCapacityRule, memoryPopulationRule, memorySpeedRule];
