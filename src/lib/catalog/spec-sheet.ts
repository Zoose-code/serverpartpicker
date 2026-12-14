import { CPU_FAMILIES, MODULE_TYPE_LABELS } from "@/lib/domain/enums";
import type { AnyProduct, ProductOf } from "@/lib/domain/product";
import { fmtGB, fmtGBs, fmtGbps, fmtNum, fmtTB, fmtW, orDash, yesNo } from "@/lib/format";

export interface SpecRow {
  /** Stable key so rows line up across products in the comparison table. */
  key: string;
  label: string;
  value: string;
  /** Numeric value for "best" highlighting in comparisons. */
  num?: number | null;
  better?: "higher" | "lower";
}
export interface SpecSection {
  title: string;
  rows: SpecRow[];
}

const row = (key: string, label: string, value: string | number | null | undefined, extra: Partial<SpecRow> = {}): SpecRow => ({
  key,
  label,
  value: value === null || value === undefined || value === "" ? "Not published" : String(value),
  ...extra,
});

function cpuSheet(p: ProductOf<"cpu">): SpecSection[] {
  const s = p.specs;
  return [
    {
      title: "Processor",
      rows: [
        row("family", "Family", CPU_FAMILIES[s.family].label),
        row("socket", "Socket", s.socket),
        row("arch", "Architecture", `${s.architecture} (${s.codename})`),
        row("cores", "Cores / threads", `${s.cores} / ${s.threads}`, { num: s.cores, better: "higher" }),
        row("coreConfig", "Core configuration", s.coreConfig),
        row("base", "Base clock", `${s.baseClockGhz} GHz`, { num: s.baseClockGhz, better: "higher" }),
        row("boost", "Boost clock", s.boostClockGhz ? `${s.boostClockGhz} GHz` : null, { num: s.boostClockGhz, better: "higher" }),
        row("l3", "L3 cache", s.l3CacheMb ? `${fmtNum(s.l3CacheMb)} MB` : null, { num: s.l3CacheMb, better: "higher" }),
        row("tdp", "TDP", fmtW(s.tdpW), { num: s.tdpW, better: "lower" }),
        row("ctdp", "Configurable TDP", s.cTdpW ? `${s.cTdpW.min}–${s.cTdpW.max} W` : "—"),
        row("sockets", "Max sockets", s.maxSockets === 1 ? "1 (single-socket only)" : `${s.maxSockets}`),
        row("link", "Inter-socket link", s.interSocketLink ?? "—"),
      ],
    },
    {
      title: "Memory",
      rows: [
        row("memgen", "Generation", s.memory.generation),
        row("memtypes", "Module types", s.memory.types.map((t) => MODULE_TYPE_LABELS[t]).join(", ")),
        row("channels", "Channels", s.memory.channels, { num: s.memory.channels, better: "higher" }),
        row("memspeed", "Max speed", `${s.memory.generation}-${s.memory.maxSpeedMT}`, { num: s.memory.maxSpeedMT, better: "higher" }),
        row("mrdimm", "MRDIMM speed", s.memory.mrdimmSpeedMT ? `${s.memory.mrdimmSpeedMT} MT/s` : "—"),
        row("memcap", "Max capacity per socket", s.memory.maxCapacityGB ? fmtGB(s.memory.maxCapacityGB) : null, { num: s.memory.maxCapacityGB, better: "higher" }),
        row("ecc", "ECC", s.memory.ecc === "supported" ? "Supported" : "Not supported"),
      ],
    },
    {
      title: "I/O",
      rows: [
        row("pcie", "PCIe lanes (1P)", `${s.pcie.lanes}× Gen${s.pcie.gen}${s.pcie.secondaryLanes ? ` + ${s.pcie.secondaryLanes}× Gen${s.pcie.secondaryGen}` : ""}`, { num: s.pcie.lanes + (s.pcie.secondaryLanes ?? 0), better: "higher" }),
        row("pcie2p", "PCIe lanes (2P platform)", s.pcie.lanes2P ?? "—"),
        row("pcienote", "PCIe note", s.pcie.note ?? "—"),
        row("igpu", "Integrated graphics", s.integratedGraphics.present === null ? null : s.integratedGraphics.present ? s.integratedGraphics.name ?? "Yes" : "None"),
        row("isa", "Instruction sets", s.instructionSets.join(", ") || "—"),
      ],
    },
  ];
}

function boardSheet(p: ProductOf<"motherboard">): SpecSection[] {
  const s = p.specs;
  return [
    {
      title: "Platform",
      rows: [
        row("socket", "Socket", `${s.socket}${s.sockets === 2 ? " × 2" : ""}`),
        row("chipset", "Chipset", s.chipset ?? "SoC (no chipset)"),
        row("cpus", "CPU support", s.cpuSupport.map((c) => `${CPU_FAMILIES[c.family].label}${c.status !== "supported" ? ` (${c.status.replace("-", " ")}${c.requirement ? `: ${c.requirement}` : ""})` : ""}`).join("; ")),
        row("tdp", "Max CPU TDP", s.maxCpuTdpW ? fmtW(s.maxCpuTdpW) : null),
        row("ff", "Form factor", `${s.formFactor} (${s.widthIn}" × ${s.depthIn}")`),
      ],
    },
    {
      title: "Memory",
      rows: [
        row("memtypes", "Module types", `${s.memory.generation} ${s.memory.types.map((t) => MODULE_TYPE_LABELS[t]).join(", ")}`),
        row("slots", "DIMM slots", `${s.memory.slots} (${s.memory.channelsPerSocket} ch × ${s.memory.dimmsPerChannel} DPC per socket)`, { num: s.memory.slots, better: "higher" }),
        row("memcap", "Max capacity", s.memory.maxCapacityGB ? fmtGB(s.memory.maxCapacityGB) : null, { num: s.memory.maxCapacityGB, better: "higher" }),
        row("ecc", "ECC", s.memory.ecc === "required" ? "Required (registered)" : s.memory.ecc === "supported" ? "Supported" : "Not supported"),
        row("speeds", "Memory speeds", s.memory.speeds.map((x) => `${x.maxMT} MT/s @ ${x.dpc}DPC${x.families ? ` (${x.families.map((f) => CPU_FAMILIES[f].label.replace(/^(AMD|Intel) /, "")).join(", ")})` : ""}${x.types ? ` [${x.types.join("/")}]` : ""}`).join("; ") || null),
      ],
    },
    {
      title: "Expansion",
      rows: [
        row("pcie", "PCIe slots", s.pcieSlots.map((x) => `${x.label}${x.cpu === null ? " [chipset]" : s.sockets === 2 ? ` [CPU${x.cpu + 1}]` : ""}`).join("; "), { num: s.pcieSlots.length, better: "higher" }),
        row("layout", "Slot spacing documented", yesNo(s.slotLayoutKnown)),
        row("bif", "Bifurcation", yesNo(s.bifurcation)),
        row("m2", "M.2", s.m2Slots.length ? s.m2Slots.map((m) => `Gen${m.gen} x${m.lanes} (${m.lengths.join("/")}, ${m.interfaces.join("/")})`).join("; ") : "None"),
        row("nvme", "NVMe connectors", s.nvmeConnectors.length ? s.nvmeConnectors.map((c) => `${c.count}× ${c.type} (Gen${c.gen} x${c.lanesEach}${c.sataPortsEach ? `, ${c.sataPortsEach} SATA each` : ""})`).join("; ") : "None"),
        row("sata", "SATA ports", s.sataPorts, { num: s.sataPorts, better: "higher" }),
        row("sas", "SAS ports", s.sasPorts || "None"),
      ],
    },
    {
      title: "Management & networking",
      rows: [
        row("lan", "Onboard network", s.networking.length ? s.networking.map((n) => `${n.ports}× ${fmtGbps(n.speedGbps)} ${n.connector}${n.controller ? ` (${n.controller})` : ""}`).join("; ") : "None"),
        row("bmc", "BMC", s.bmc ? `${s.bmc.controller}${s.bmc.dedicatedPort ? ", dedicated port" : ""}${s.bmc.ipmi ? ", IPMI" : ""}${s.bmc.redfish ? ", Redfish" : ""}` : s.bmcModuleHeader ? `Optional module (${s.bmcModuleHeader} header)` : "None"),
        row("eps", "EPS 8-pin connectors", s.power.eps8),
        row("cooling", "Included cooling", s.includedCooling ?? "—"),
      ],
    },
  ];
}

function memorySheet(p: ProductOf<"memory">): SpecSection[] {
  const s = p.specs;
  return [
    {
      title: "Module",
      rows: [
        row("type", "Type", `${s.generation} ${MODULE_TYPE_LABELS[s.moduleType]}`),
        row("cap", "Capacity", fmtGB(s.capacityGB), { num: s.capacityGB, better: "higher" }),
        row("speed", "Speed", `${s.generation}-${s.speedMT}`, { num: s.speedMT, better: "higher" }),
        row("cl", "CAS latency", s.casLatency ? `CL${s.casLatency}` : null, { num: s.casLatency, better: "lower" }),
        row("ranks", "Ranks / organisation", `${s.rankLabel}`),
        row("ecc", "ECC", s.ecc ? `Yes${s.eccLayout ? ` (${s.eccLayout})` : ""}` : "No"),
        row("volt", "Voltage", `${s.voltage} V`),
      ],
    },
  ];
}

function gpuSheet(p: ProductOf<"gpu">): SpecSection[] {
  const s = p.specs;
  const c = s.compute;
  return [
    {
      title: "Accelerator",
      rows: [
        row("line", "Product line", s.line),
        row("arch", "Architecture", s.architecture),
        row("ff", "Form factor", s.formFactor === "PCIe" ? "PCIe add-in card" : `${s.formFactor} module (needs vendor baseboard)`),
        row("power", "Board power", `${fmtW(s.boardPowerW)}${s.boardPowerMaxW ? ` (up to ${s.boardPowerMaxW} W)` : ""}`, { num: s.boardPowerW, better: "lower" }),
        row("pcie", "Host interface", `PCIe ${s.pcieGen}.0 x${s.pcieLanes}`),
      ],
    },
    {
      title: "Memory",
      rows: [
        row("vram", "Memory", `${fmtNum(s.memoryGB)} GB ${s.memoryType}`, { num: s.memoryGB, better: "higher" }),
        row("bw", "Memory bandwidth", fmtGBs(s.memoryBandwidthGBs), { num: s.memoryBandwidthGBs, better: "higher" }),
        row("bus", "Memory bus", s.memoryBusBits ? `${s.memoryBusBits}-bit` : null),
        row("ecc", "ECC memory", yesNo(s.eccMemory)),
      ],
    },
    {
      title: "Compute (dense, vendor figures)",
      rows: [
        row("fp64", "FP64", c.fp64Tflops ? `${fmtNum(c.fp64Tflops, 1)} TFLOPS` : null, { num: c.fp64Tflops, better: "higher" }),
        row("fp32", "FP32", c.fp32Tflops ? `${fmtNum(c.fp32Tflops, 1)} TFLOPS` : null, { num: c.fp32Tflops, better: "higher" }),
        row("fp16", "FP16/BF16 tensor", c.fp16TensorTflops ? `${fmtNum(c.fp16TensorTflops, 1)} TFLOPS` : null, { num: c.fp16TensorTflops, better: "higher" }),
        row("fp8", "FP8 tensor", c.fp8TensorTflops ? `${fmtNum(c.fp8TensorTflops, 1)} TFLOPS` : null, { num: c.fp8TensorTflops, better: "higher" }),
        row("peak", "Vendor headline figure", c.peakAi ? `${fmtNum(c.peakAi.value)} ${c.peakAi.unit} ${c.peakAi.precision}${c.peakAi.sparse ? " (with sparsity)" : ""}` : "—"),
        row("cnote", "Note", c.note ?? "—"),
      ],
    },
    {
      title: "Physical & power",
      rows: [
        row("slots", "Slot width", s.formFactor === "PCIe" ? `${s.slotWidth}-slot` : "n/a", { num: s.formFactor === "PCIe" ? s.slotWidth : null, better: "lower" }),
        row("len", "Length", s.lengthMm ? `${s.lengthMm} mm` : null, { num: s.lengthMm, better: "lower" }),
        row("height", "Height", s.formFactor === "PCIe" ? (s.fullHeight ? `Full height${s.heightMm ? ` (${s.heightMm} mm)` : ""}` : `Low profile${s.lowProfileBracket ? " (LP bracket)" : ""}`) : "n/a"),
        row("cooling", "Cooling", s.cooling === "passive" ? "Passive (needs chassis airflow)" : s.cooling),
        row("conn", "Power connectors", s.powerConnectors === null ? null : s.powerConnectors.length ? s.powerConnectors.map((x) => `${x.count}× ${x.type}`).join(", ") : "None (slot powered)"),
        row("connloc", "Connector location", s.powerConnectorLocation ?? "—"),
        row("multi", "Multi-GPU link", s.multiGpu.interconnect ? `${s.multiGpu.interconnect}${s.multiGpu.maxLinked ? `, up to ${s.multiGpu.maxLinked} GPUs` : ""}${s.multiGpu.bandwidthGBs ? `, ${fmtGBs(s.multiGpu.bandwidthGBs)}` : ""}` : "None (PCIe only)"),
        row("display", "Display outputs", s.displayOutputs || "None"),
        row("virt", "Virtualisation", s.virtualization ?? "—"),
      ],
    },
  ];
}

function storageSheet(p: ProductOf<"storage">): SpecSection[] {
  const s = p.specs;
  return [
    {
      title: "Drive",
      rows: [
        row("kind", "Type", `${s.kind} · ${s.segment}`),
        row("cap", "Capacity", fmtTB(s.capacityTB), { num: s.capacityTB, better: "higher" }),
        row("iface", "Interface", s.interfaceDetail),
        row("ff", "Form factor", `${s.formFactor}${s.heightMm ? ` (${s.heightMm} mm)` : ""}`),
        row("conn", "Connector", s.connector),
        row("rpm", "Spindle speed", s.rpm ? `${s.rpm} rpm` : s.kind === "SSD" ? "—" : null),
        row("nand", "NAND", s.kind === "SSD" ? s.nand : "—"),
      ],
    },
    {
      title: "Performance & endurance",
      rows: [
        row("seqr", "Sequential read", s.seqReadMBs ? `${fmtNum(s.seqReadMBs)} MB/s` : null, { num: s.seqReadMBs, better: "higher" }),
        row("seqw", "Sequential write", s.seqWriteMBs ? `${fmtNum(s.seqWriteMBs)} MB/s` : null, { num: s.seqWriteMBs, better: "higher" }),
        row("rr", "Random read", s.randReadKIops ? `${fmtNum(s.randReadKIops)}K IOPS` : s.kind === "HDD" ? "—" : null, { num: s.randReadKIops, better: "higher" }),
        row("rw", "Random write", s.randWriteKIops ? `${fmtNum(s.randWriteKIops)}K IOPS` : s.kind === "HDD" ? "—" : null, { num: s.randWriteKIops, better: "higher" }),
        row("dwpd", "Endurance", s.enduranceDwpd ? `${s.enduranceDwpd} DWPD` : s.enduranceTbw ? `${fmtNum(s.enduranceTbw)} TBW` : s.workloadTbYr ? `${s.workloadTbYr} TB/yr workload` : null),
        row("plp", "Power-loss protection", yesNo(s.plp)),
        row("power", "Active power", s.powerActiveW ? fmtW(s.powerActiveW) : null, { num: s.powerActiveW, better: "lower" }),
      ],
    },
  ];
}

function psuSheet(p: ProductOf<"psu">): SpecSection[] {
  const s = p.specs;
  return [
    {
      title: "Power supply",
      rows: [
        row("ff", "Form factor", s.formFactor === "Redundant module" ? `Redundant module (${s.moduleFamily})` : s.formFactor),
        row("w", "Rated output", fmtW(s.wattage), { num: s.wattage, better: "higher" }),
        row("input", "Output by input voltage", s.outputByInput.length ? s.outputByInput.map((b) => `${b.minV}–${b.maxV} V: ${fmtW(b.watts)}`).join("; ") : "Full rating at 100–240 V"),
        row("eff", "Efficiency", s.efficiency),
        row("atx", "ATX version", s.atxVersion ?? "—"),
        row("modular", "Modular", s.modular),
        row("len", "Length", s.lengthMm ? `${s.lengthMm} mm` : s.formFactor === "Redundant module" ? "—" : null),
        row("conn", "Connectors", s.formFactor === "Redundant module" ? "Via chassis power distribution board" : s.connectors ? `EPS 8-pin ×${s.connectors.eps8}, PCIe 8-pin ×${s.connectors.pcie8}, 12V-2x6 ×${s.connectors.h12v2x6}${s.connectors.sata ? `, SATA ×${s.connectors.sata}` : ""}` : null),
      ],
    },
  ];
}

function chassisSheet(p: ProductOf<"chassis">): SpecSection[] {
  const s = p.specs;
  if (s.bladeOnly) {
    return [{ title: "Enclosure", rows: [row("type", "Type", `${s.type}${s.rackUnits ? ` (${s.rackUnits}U)` : ""}`), row("blade", "Compute", "Vendor blade/compute sleds only"), row("psu", "Power", s.psu.moduleFamily)] }];
  }
  return [
    {
      title: "Chassis",
      rows: [
        row("type", "Type", `${s.type}${s.rackUnits ? ` (${s.rackUnits}U)` : ""}`),
        row("mb", "Motherboards", `${s.motherboard.formFactors.join(", ")}${s.motherboard.maxWidthIn ? ` (up to ${s.motherboard.maxWidthIn}" × ${s.motherboard.maxDepthIn}")` : ""}`),
        row("bays", "Drive bays", s.bays.map((b) => `${b.count}× ${b.formFactor}${b.hotSwap ? " hot-swap" : ""}${b.interfaces.length ? ` (${b.interfaces.join("/")})` : ""}`).join("; ") || "None", { num: s.bays.reduce((n, b) => n + (b.formFactor === '5.25"' ? 0 : b.count), 0), better: "higher" }),
        row("bp", "Backplane", s.backplane ? `${s.backplane.type}${s.backplane.connectors ? `, ${s.backplane.connectors}` : ""}${s.backplane.nvmeBays ? `, ${s.backplane.nvmeBays} NVMe bays` : ""}` : "None / not applicable"),
        row("depth", "Depth", s.depthMm ? `${s.depthMm} mm` : null, { num: s.depthMm, better: "lower" }),
        row("airflow", "Airflow", s.airflow),
        row("fans", "Fans", s.fans),
      ],
    },
    {
      title: "Expansion & clearance",
      rows: [
        row("slots", "Expansion slots", `${s.expansionSlots} (${s.slotHeight})`, { num: s.expansionSlots, better: "higher" }),
        row("gpulen", "Max GPU length", s.maxGpuLengthMm ? `${s.maxGpuLengthMm} mm` : null, { num: s.maxGpuLengthMm, better: "higher" }),
        row("gpus", "Double-width GPUs", s.gpu.maxDoubleWidth ?? null, { num: s.gpu.maxDoubleWidth, better: "higher" }),
        row("passive", "Passive GPU airflow", s.gpu.passiveAirflow === "qualified" ? "Qualified" : s.gpu.passiveAirflow === "possible" ? "Possible (verify)" : "Not provided"),
        row("cooler", "Max cooler height", s.maxCoolerHeightMm ? `${s.maxCoolerHeightMm} mm` : null, { num: s.maxCoolerHeightMm, better: "higher" }),
        row("rad", "Radiator support", s.radiatorSupportMm.length ? s.radiatorSupportMm.map((r) => `${r} mm`).join(", ") : "—"),
      ],
    },
    {
      title: "Power",
      rows: [
        row("psuff", "PSU type", s.psu.moduleFamily ? `${s.psu.moduleFamily} modules (${s.psu.bays} bays)` : s.psu.formFactors.join(", ")),
        row("included", "Included PSUs", s.psu.included ? `${s.psu.included.count}× ${s.psu.included.model}` : "None"),
        row("psulen", "Max PSU length", s.psu.maxPsuLengthMm ? `${s.psu.maxPsuLengthMm} mm` : "—"),
      ],
    },
  ];
}

function coolerSheet(p: ProductOf<"cooler">): SpecSection[] {
  const s = p.specs;
  return [
    {
      title: "Cooling",
      rows: [
        row("type", "Type", s.type),
        row("sockets", "Sockets", s.type === "Fan" ? "—" : s.sockets.join(", ")),
        row("tdp", "TDP rating", s.type === "Fan" ? "—" : s.maxTdpW ? fmtW(s.maxTdpW) : null, { num: s.maxTdpW, better: "higher" }),
        row("height", "Height", s.heightMm ? `${s.heightMm} mm` : s.type === "Fan" ? "—" : null, { num: s.heightMm, better: "lower" }),
        row("rack", "Rack height", s.minRackUnits ? `${s.minRackUnits}U and taller` : s.type === "Fan" ? "—" : "Not rack-rated"),
        row("rad", "Radiator", s.radiatorMm ? `${s.radiatorMm} mm` : "—"),
        row("fans", "Fans", s.fans ?? (s.fanSizeMm ? `${s.fanSizeMm} mm` : "—")),
        row("rpm", "Max speed", s.maxRpm ? `${fmtNum(s.maxRpm)} rpm` : "—"),
        row("airflow", "Airflow", s.airflowM3h ? `${s.airflowM3h} m³/h` : "—", { num: s.airflowM3h, better: "higher" }),
      ],
    },
  ];
}

function networkSheet(p: ProductOf<"network">): SpecSection[] {
  const s = p.specs;
  return [
    {
      title: "Adapter",
      rows: [
        row("proto", "Protocol", `${s.protocol}${s.vpi ? " (VPI: InfiniBand or Ethernet)" : ""}`),
        row("ports", "Ports", `${s.ports}× ${fmtGbps(s.portSpeedGbps)} ${s.portType}`, { num: s.ports * s.portSpeedGbps, better: "higher" }),
        row("agg", "Card bandwidth limit", s.maxAggregateGbps ? fmtGbps(s.maxAggregateGbps) : "Ports × speed"),
        row("pcie", "Host interface", `PCIe ${s.pcieGen}.0 x${s.pcieLanes}`),
        row("ctrl", "Controller", s.controller),
        row("lp", "Low-profile bracket", yesNo(s.lowProfileBracket)),
        row("power", "Max power", s.maxPowerW ? fmtW(s.maxPowerW) : "—"),
        row("features", "Features", s.features.join(", ") || "—"),
        row("xcvr", "Cabling", s.transceivers ?? "—"),
      ],
    },
  ];
}

function accessorySheet(p: ProductOf<"accessory">): SpecSection[] {
  const s = p.specs;
  const rows: SpecRow[] = [row("kind", "Kind", s.kind)];
  if (s.requiresSlot) rows.push(row("pcie", "Host interface", s.pcieLanes ? `PCIe ${s.pcieGen}.0 x${s.pcieLanes}` : "Slot power only"));
  if (s.internalPorts !== null) rows.push(row("ports", "Internal ports / lanes", s.internalPorts));
  if (s.connectors) rows.push(row("conn", "Connectors", s.connectors));
  if (s.protocols.length) rows.push(row("proto", "Protocols", s.protocols.join(", ")));
  if (s.maxNvmeDrives) rows.push(row("nvme", "Direct NVMe drives", s.maxNvmeDrives));
  if (s.cacheGB) rows.push(row("cache", "Cache", `${s.cacheGB} GB`));
  if (s.raidLevels.length) rows.push(row("raid", "RAID levels", s.raidLevels.join(", ")));
  if (s.m2Slots) rows.push(row("m2", "M.2 slots", `${s.m2Slots}${s.requiresBifurcation ? " (requires slot bifurcation)" : ""}`));
  if (s.bmcHeader) rows.push(row("bmc", "Board header", s.bmcHeader));
  if (s.switch) {
    rows.push(row("sw", "Ports", s.switch.ports.map((x) => `${x.count}× ${fmtGbps(x.speedGbps)} ${x.portType}`).join(", ")));
    rows.push(row("swproto", "Fabric", `${s.switch.protocol}, ${s.switch.managed ? "managed" : "unmanaged"}, ${s.switch.rackUnits}U`));
  }
  if (s.rack) rows.push(row("rack", "Rack", `${s.rack.units}U ${s.rack.postType}, equipment depth ${s.rack.minDepthMm}–${s.rack.maxDepthMm} mm`));
  return [{ title: "Specifications", rows }];
}

export function specSheet(p: AnyProduct): SpecSection[] {
  switch (p.category) {
    case "cpu": return cpuSheet(p);
    case "motherboard": return boardSheet(p);
    case "memory": return memorySheet(p);
    case "gpu": return gpuSheet(p);
    case "storage": return storageSheet(p);
    case "psu": return psuSheet(p);
    case "chassis": return chassisSheet(p);
    case "cooler": return coolerSheet(p);
    case "network": return networkSheet(p);
    case "accessory": return accessorySheet(p);
  }
}

export { orDash };
