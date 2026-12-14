import { CPU_FAMILIES } from "@/lib/domain/enums";
import { defineRule } from "../rule";
import { itemLabel, plural } from "../context";

const famLabel = (f: string) => CPU_FAMILIES[f as keyof typeof CPU_FAMILIES]?.label ?? f;

export const singleBoardRule = defineRule({
  id: "build.single-platform",
  group: "platform",
  title: "One motherboard and one chassis",
  description:
    "A build describes one server: it may contain at most one motherboard and one chassis. Multi-node systems should be modelled as separate builds.",
  run(ctx, out) {
    for (const cat of ["motherboard", "chassis"] as const) {
      const items = ctx.of(cat);
      const qty = ctx.qty(cat);
      if (qty > 1) {
        out.fail(
          `More than one ${cat}`,
          `The build contains ${qty} ${cat === "motherboard" ? "motherboards" : "chassis"}. A single server uses exactly one; remove the extra ${cat === "motherboard" ? "board" : "chassis"} or create a separate build per node.`,
          items.map((i) => i.itemId),
        );
      }
    }
  },
});

export const cpuSocketRule = defineRule({
  id: "platform.cpu-socket",
  group: "platform",
  title: "CPU socket matches motherboard",
  description:
    "Compares the processor package socket with the motherboard socket (e.g. SP5, sTR5, LGA4677). A mismatch is physically incompatible.",
  run(ctx, out) {
    const board = ctx.board;
    if (!board) return;
    for (const cpu of ctx.cpus) {
      const c = cpu.product.specs;
      const b = board.product.specs;
      if (c.socket !== b.socket) {
        out.fail(
          "Socket mismatch",
          `${cpu.product.name} uses socket ${c.socket}, but ${board.product.name} has socket ${b.socket}. The processor cannot be installed in this board.`,
          [cpu.itemId, board.itemId],
        );
      } else {
        out.pass("Socket matches", `${cpu.product.name} and ${board.product.name} both use socket ${c.socket}.`, [cpu.itemId, board.itemId]);
      }
    }
  },
});

export const cpuSupportRule = defineRule({
  id: "platform.cpu-support",
  group: "platform",
  title: "CPU family, chipset, BIOS and power support",
  description:
    "A matching socket is not sufficient. The board must list the CPU family (chipset and firmware support), may require a minimum BIOS version or board revision, and must be able to deliver the CPU's TDP. Families sharing a socket but needing different chipsets (e.g. Xeon W-3400 on W790 vs Xeon Scalable on C741, both LGA4677) are flagged as incompatible.",
  run(ctx, out) {
    const board = ctx.board;
    if (!board) return;
    const b = board.product.specs;
    for (const cpu of ctx.cpus) {
      const c = cpu.product.specs;
      if (c.socket !== b.socket) continue; // reported by the socket rule
      const ids = [cpu.itemId, board.itemId];
      const entry = b.cpuSupport.find((s) => s.family === c.family);
      if (!entry) {
        const supported = b.cpuSupport.map((s) => famLabel(s.family)).join(", ");
        out.fail(
          "CPU family not supported by board",
          `${board.product.name} (${b.chipset ?? "no chipset"}) shares socket ${b.socket} with ${cpu.product.name}, but does not support ${famLabel(c.family)} processors. Supported families: ${supported}. Socket compatibility alone does not mean the platform's chipset and firmware support the CPU.`,
          ids,
        );
        continue;
      }
      if (entry.status === "bios-update") {
        out.warn(
          "BIOS update required",
          `${famLabel(c.family)} support on ${board.product.name} requires ${entry.requirement ?? "a newer BIOS"}. Boards shipped with older firmware will not POST with this CPU; confirm the installed BIOS version or use a BIOS-flashback/BMC update before installing the processor.`,
          ids,
          entry.note ? [entry.note] : undefined,
        );
      } else if (entry.status === "board-revision") {
        out.warn(
          "Specific board revision required",
          `${famLabel(c.family)} processors are only supported on ${entry.requirement ?? "a later board revision"} of ${board.product.name}. Earlier revisions cannot be upgraded by BIOS; confirm the revision with the seller.`,
          ids,
          entry.note ? [entry.note] : undefined,
        );
      } else if (entry.status === "unverified") {
        out.warn(
          "CPU support not confirmed",
          `We could not confirm that ${board.product.name} supports ${famLabel(c.family)} processors. Check the vendor's CPU support list and required BIOS version before buying.`,
          ids,
          entry.note ? [entry.note] : undefined,
        );
      } else if (entry.status === "limited") {
        out.warn("Supported with limitations", `${cpu.product.name} works in ${board.product.name} with limitations: ${entry.note ?? entry.requirement ?? "see vendor documentation"}.`, ids);
      } else {
        out.pass("CPU family supported", `${board.product.name} lists support for ${famLabel(c.family)} processors.`, ids, entry.note ? [entry.note] : undefined);
      }

      if (b.maxCpuTdpW !== null) {
        if (c.tdpW > b.maxCpuTdpW) {
          out.fail(
            "CPU TDP exceeds board limit",
            `${cpu.product.name} has a ${c.tdpW} W TDP, but ${board.product.name} is rated for CPUs up to ${b.maxCpuTdpW} W. The board's power delivery is not specified for this processor.`,
            ids,
          );
        } else if (c.cTdpW && c.cTdpW.max > b.maxCpuTdpW) {
          out.warn(
            "Configurable TDP above board limit",
            `${cpu.product.name} runs at ${c.tdpW} W by default (within the board's ${b.maxCpuTdpW} W limit), but its configurable TDP goes up to ${c.cTdpW.max} W. Do not raise cTDP above ${b.maxCpuTdpW} W in BIOS.`,
            ids,
          );
        }
      } else {
        out.warn(
          "Board TDP limit not published",
          `The maximum CPU TDP for ${board.product.name} is not in our data, so the ${c.tdpW} W rating of ${cpu.product.name} could not be checked against VRM capacity. Check the vendor CPU support list.`,
          ids,
        );
      }
    }
  },
});

export const cpuCountRule = defineRule({
  id: "platform.cpu-count",
  group: "platform",
  title: "Processor count vs sockets",
  description:
    "Checks the number of CPUs against the board's sockets and each CPU's maximum socket count. Single-socket SKUs (e.g. AMD EPYC 'P' parts) cannot be used in dual-socket systems. A dual-socket board with one CPU is flagged because resources wired to the empty socket become unavailable.",
  run(ctx, out) {
    const board = ctx.board;
    const n = ctx.cpuCount;
    if (n === 0) return;
    for (const cpu of ctx.cpus) {
      if (n > cpu.product.specs.maxSockets) {
        out.fail(
          "Single-socket processor in multi-socket build",
          `${cpu.product.name} supports at most ${plural(cpu.product.specs.maxSockets, "socket")}, but the build has ${n} CPUs. ${cpu.product.specs.maxSockets === 1 ? "Single-socket (P-series / 1P) SKUs have their inter-socket links disabled." : ""}`.trim(),
          [cpu.itemId],
        );
      }
    }
    if (!board) return;
    const b = board.product.specs;
    if (n > b.sockets) {
      out.fail("Too many CPUs", `${board.product.name} has ${plural(b.sockets, "socket")}, but the build contains ${n} CPUs.`, [board.itemId, ...ctx.cpus.map((c) => c.itemId)]);
    } else if (n < b.sockets) {
      const lostSlots = b.pcieSlots.filter((s) => s.cpu !== null && s.cpu >= n).map((s) => s.label);
      const lostM2 = b.m2Slots.filter((s) => s.cpu !== null && s.cpu >= n).length;
      const lostNvme = b.nvmeConnectors.filter((s) => s.cpu !== null && s.cpu >= n).reduce((k, c) => k + c.count, 0);
      const details = [
        `DIMM slots usable: ${Math.round((b.memory.slots / b.sockets) * n)} of ${b.memory.slots}`,
        lostSlots.length ? `PCIe slots unavailable: ${lostSlots.join(", ")}` : null,
        lostM2 ? `M.2 slots unavailable: ${lostM2}` : null,
        lostNvme ? `NVMe connectors unavailable: ${lostNvme}` : null,
      ].filter((d): d is string => d !== null);
      out.warn(
        "Dual-socket board with one CPU",
        `${board.product.name} is a ${b.sockets}-socket board but only ${plural(n, "CPU")} is installed. Memory and I/O wired to the empty socket cannot be used; some boards also require CPU1 to be populated first.`,
        [board.itemId, ...ctx.cpus.map((c) => c.itemId)],
        details,
      );
    } else {
      out.pass("Sockets populated", `${plural(n, "CPU")} installed in a ${b.sockets}-socket board.`, [board.itemId, ...ctx.cpus.map((c) => c.itemId)]);
    }
  },
});

export const cpuPairingRule = defineRule({
  id: "platform.cpu-pairing",
  group: "platform",
  title: "Dual-socket CPU pairing",
  description:
    "Multi-socket servers require identical processors (same model, and in practice the same stepping and firmware). Mixed models are incompatible.",
  run(ctx, out) {
    if (ctx.cpuCount < 2) return;
    const models = ctx.cpus;
    if (models.length > 1) {
      out.fail(
        "Mismatched processors",
        `Multi-socket systems require identical CPUs. This build mixes ${models.map((m) => m.product.name).join(" and ")}. Use ${ctx.cpuCount}× of the same model.`,
        models.map((m) => m.itemId),
      );
    } else {
      const c = models[0].product.specs;
      out.pass(
        "Identical processors",
        `${ctx.cpuCount}× ${models[0].product.name} — matched pair${c.interSocketLink ? ` linked by ${c.interSocketLink}` : ""}. Use CPUs from the same stepping where possible.`,
        [models[0].itemId],
      );
    }
  },
});

export const bmcRule = defineRule({
  id: "platform.bmc",
  group: "platform",
  title: "Out-of-band management (BMC / IPMI)",
  description:
    "Servers are normally managed out-of-band through a BMC (IPMI/Redfish). Warns when the board has none, and checks BMC add-on modules against the board's module header.",
  run(ctx, out) {
    const board = ctx.board;
    if (!board) return;
    const b = board.product.specs;
    const modules = ctx.of("accessory").filter((a) => a.product.specs.kind === "BMC module");
    for (const m of modules) {
      const header = m.product.specs.bmcHeader;
      if (b.bmc) {
        out.warn("Redundant BMC module", `${board.product.name} already has an integrated ${b.bmc.controller} BMC; ${m.product.name} is not needed.`, [m.itemId, board.itemId]);
      } else if (!b.bmcModuleHeader || b.bmcModuleHeader !== header) {
        out.fail(
          "BMC module not supported",
          `${m.product.name} requires a ${header ?? "vendor-specific"} header, which ${board.product.name} does not have.`,
          [m.itemId, board.itemId],
        );
      } else {
        out.pass("BMC module supported", `${m.product.name} fits the ${header} header on ${board.product.name}.`, [m.itemId, board.itemId]);
      }
    }
    if (b.bmc) {
      out.pass(
        "Integrated BMC",
        `${b.bmc.controller} BMC${b.bmc.ipmi ? " with IPMI" : ""}${b.bmc.redfish ? " and Redfish" : ""}${b.bmc.dedicatedPort ? ", dedicated management port" : ""}.`,
        [board.itemId],
      );
    } else if (modules.length === 0) {
      out.warn(
        "No out-of-band management",
        `${board.product.name} has no integrated BMC${b.bmcModuleHeader ? ` (an optional ${b.bmcModuleHeader} module is supported)` : ""}. Remote power control, KVM and hardware monitoring will not be available.`,
        [board.itemId],
      );
    }
  },
});

export const numaRule = defineRule({
  id: "platform.numa",
  group: "platform",
  title: "NUMA topology and memory balance",
  description:
    "Describes the NUMA layout, warns when memory is unevenly distributed across sockets, and when GPUs and high-speed NICs sit on different sockets (cross-socket traffic for GPUDirect RDMA).",
  run(ctx, out) {
    const n = Math.min(ctx.cpuCount, ctx.board?.product.specs.sockets ?? ctx.cpuCount);
    if (n === 0) return;
    const cpu = ctx.cpu!.product.specs;
    const mem = ctx.memory;
    const ids = ctx.cpus.map((c) => c.itemId);
    if (n >= 2) {
      out.note(
        "NUMA topology",
        `${n} sockets → at least ${n} NUMA nodes. ${cpu.family.startsWith("epyc") ? "EPYC can expose up to 4 nodes per socket (NPS4) for HPC workloads." : "Sub-NUMA clustering (SNC) can split each socket further."} Pin latency-sensitive workloads and their memory to one node.`,
        ids,
      );
      if (mem.modules > 0 && mem.modules % n !== 0) {
        out.warn(
          "Unequal memory per socket",
          `${mem.modules} DIMMs cannot be split evenly across ${n} sockets. NUMA nodes will have different capacity and bandwidth, which hurts performance predictability. Use a multiple of ${n}.`,
          ctx.of("memory").map((m) => m.itemId),
        );
      }
      const gpus = ctx.pcie.assignments.filter((a) => a.card.kind === "gpu");
      const fastNics = ctx.pcie.assignments.filter((a) => {
        if (a.card.kind !== "nic") return false;
        const nic = ctx.of("network").find((x) => x.itemId === a.card.itemId);
        return (nic?.product.specs.portSpeedGbps ?? 0) >= 100;
      });
      const gpuSockets = new Set(gpus.map((g) => g.slot.cpu));
      const nicSockets = new Set(fastNics.map((g) => g.slot.cpu));
      if (gpus.length && fastNics.length && ![...gpuSockets].some((s) => nicSockets.has(s))) {
        out.warn(
          "GPUs and high-speed NICs on different sockets",
          "All GPUs are attached to one CPU while the ≥100 Gb/s NICs are attached to the other. GPUDirect RDMA traffic would cross the inter-socket link; place at least one NIC on each GPU-hosting socket.",
          [...gpus.map((g) => g.card.itemId), ...fastNics.map((g) => g.card.itemId)],
        );
      }
    } else if (cpu.family.startsWith("epyc") && cpu.cores >= 32) {
      out.note("NUMA topology", `Single socket. ${itemLabel(ctx.cpu!)} defaults to one NUMA node (NPS1); NPS2/NPS4 can be enabled in BIOS for locality-sensitive workloads.`, ids);
    }
  },
});

export const platformRules = [singleBoardRule, cpuSocketRule, cpuSupportRule, cpuCountRule, cpuPairingRule, bmcRule, numaRule];
