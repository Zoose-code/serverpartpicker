import { CPU_FAMILIES, MODULE_TYPE_LABELS, type CategoryKey } from "@/lib/domain/enums";
import type { AnyProduct, ProductOf } from "@/lib/domain/product";
import { fmtGB, fmtGBs, fmtGbps, fmtNum, fmtTB, fmtW } from "@/lib/format";

/**
 * Per-category table columns and filter facets. Pure functions over the
 * product shape, shared by the parts database (server) and the part picker
 * (client).
 */
export interface Column {
  key: string;
  label: string;
  value: (p: AnyProduct) => string;
  sort?: (p: AnyProduct) => number | string | null;
  align?: "right";
}

export type FacetValue = string | number | boolean | string[] | null;
export interface Facet {
  key: string;
  label: string;
  kind: "enum" | "range";
  get: (p: AnyProduct) => FacetValue;
  unit?: string;
}

type Typed<C extends CategoryKey> = { columns: Array<Omit<Column, "value" | "sort"> & { value: (p: ProductOf<C>) => string; sort?: (p: ProductOf<C>) => number | string | null }>; facets: Array<Omit<Facet, "get"> & { get: (p: ProductOf<C>) => FacetValue }> };

const CPU: Typed<"cpu"> = {
  columns: [
    { key: "socket", label: "Socket", value: (p) => p.specs.socket, sort: (p) => p.specs.socket },
    { key: "cores", label: "Cores / threads", value: (p) => `${p.specs.cores} / ${p.specs.threads}`, sort: (p) => p.specs.cores, align: "right" },
    { key: "clock", label: "Base / boost", value: (p) => `${p.specs.baseClockGhz}${p.specs.boostClockGhz ? ` / ${p.specs.boostClockGhz}` : ""} GHz`, sort: (p) => p.specs.boostClockGhz ?? p.specs.baseClockGhz, align: "right" },
    { key: "tdp", label: "TDP", value: (p) => fmtW(p.specs.tdpW), sort: (p) => p.specs.tdpW, align: "right" },
    { key: "mem", label: "Memory", value: (p) => `${p.specs.memory.channels}ch ${p.specs.memory.generation}-${p.specs.memory.maxSpeedMT}`, sort: (p) => p.specs.memory.channels },
    { key: "pcie", label: "PCIe", value: (p) => `${p.specs.pcie.lanes + (p.specs.pcie.secondaryLanes ?? 0)}× Gen${p.specs.pcie.gen}`, sort: (p) => p.specs.pcie.lanes, align: "right" },
  ],
  facets: [
    { key: "family", label: "Family", kind: "enum", get: (p) => CPU_FAMILIES[p.specs.family].label },
    { key: "socket", label: "Socket", kind: "enum", get: (p) => p.specs.socket },
    { key: "sockets", label: "Multi-socket", kind: "enum", get: (p) => (p.specs.maxSockets > 1 ? "2P capable" : "1P only") },
    { key: "cores", label: "Cores", kind: "range", get: (p) => p.specs.cores },
    { key: "tdp", label: "TDP", kind: "range", get: (p) => p.specs.tdpW, unit: "W" },
    { key: "memgen", label: "Memory", kind: "enum", get: (p) => p.specs.memory.generation },
  ],
};

const BOARD: Typed<"motherboard"> = {
  columns: [
    { key: "socket", label: "Socket", value: (p) => `${p.specs.socket}${p.specs.sockets === 2 ? " ×2" : ""}`, sort: (p) => p.specs.socket },
    { key: "ff", label: "Form factor", value: (p) => p.specs.formFactor, sort: (p) => p.specs.formFactor },
    { key: "mem", label: "Memory", value: (p) => `${p.specs.memory.slots}× ${p.specs.memory.generation} ${p.specs.memory.types.includes("RDIMM") ? "RDIMM" : p.specs.memory.types[0]}`, sort: (p) => p.specs.memory.slots, align: "right" },
    { key: "pcie", label: "PCIe slots", value: (p) => `${p.specs.pcieSlots.length} (${p.specs.pcieSlots.filter((s) => s.lanes === 16).length}× x16)`, sort: (p) => p.specs.pcieSlots.length, align: "right" },
    { key: "lan", label: "Onboard LAN", value: (p) => p.specs.networking.map((n) => `${n.ports}× ${fmtGbps(n.speedGbps)}`).join(", ") || "—", sort: (p) => Math.max(0, ...p.specs.networking.map((n) => n.speedGbps)) },
    { key: "bmc", label: "BMC", value: (p) => (p.specs.bmc ? p.specs.bmc.controller.replace("ASPEED ", "") : p.specs.bmcModuleHeader ? "Optional" : "None") },
  ],
  facets: [
    { key: "socket", label: "Socket", kind: "enum", get: (p) => p.specs.socket },
    { key: "sockets", label: "Sockets", kind: "enum", get: (p) => (p.specs.sockets === 2 ? "Dual socket" : "Single socket") },
    { key: "ff", label: "Form factor", kind: "enum", get: (p) => p.specs.formFactor },
    { key: "memtype", label: "Memory type", kind: "enum", get: (p) => p.specs.memory.types.map((t) => `${p.specs.memory.generation} ${t}`) },
    { key: "families", label: "CPU family", kind: "enum", get: (p) => p.specs.cpuSupport.map((c) => CPU_FAMILIES[c.family].label) },
    { key: "slots", label: "DIMM slots", kind: "range", get: (p) => p.specs.memory.slots },
  ],
};

const MEMORY: Typed<"memory"> = {
  columns: [
    { key: "type", label: "Type", value: (p) => `${p.specs.generation} ${MODULE_TYPE_LABELS[p.specs.moduleType]}`, sort: (p) => p.specs.moduleType },
    { key: "cap", label: "Capacity", value: (p) => fmtGB(p.specs.capacityGB), sort: (p) => p.specs.capacityGB, align: "right" },
    { key: "speed", label: "Speed", value: (p) => `${p.specs.speedMT} MT/s`, sort: (p) => p.specs.speedMT, align: "right" },
    { key: "ranks", label: "Ranks", value: (p) => p.specs.rankLabel },
    { key: "cl", label: "CAS", value: (p) => (p.specs.casLatency ? `CL${p.specs.casLatency}` : "—"), sort: (p) => p.specs.casLatency, align: "right" },
    { key: "ecc", label: "ECC", value: (p) => (p.specs.ecc ? "Yes" : "No") },
  ],
  facets: [
    { key: "gen", label: "Generation", kind: "enum", get: (p) => p.specs.generation },
    { key: "type", label: "Module type", kind: "enum", get: (p) => MODULE_TYPE_LABELS[p.specs.moduleType] },
    { key: "cap", label: "Capacity", kind: "enum", get: (p) => fmtGB(p.specs.capacityGB) },
    { key: "speed", label: "Speed (MT/s)", kind: "enum", get: (p) => String(p.specs.speedMT) },
    { key: "ecc", label: "ECC", kind: "enum", get: (p) => (p.specs.ecc ? "ECC" : "Non-ECC") },
  ],
};

const GPU: Typed<"gpu"> = {
  columns: [
    { key: "vram", label: "Memory", value: (p) => `${fmtNum(p.specs.memoryGB)} GB ${p.specs.memoryType}`, sort: (p) => p.specs.memoryGB, align: "right" },
    { key: "bw", label: "Bandwidth", value: (p) => fmtGBs(p.specs.memoryBandwidthGBs), sort: (p) => p.specs.memoryBandwidthGBs, align: "right" },
    { key: "fp16", label: "FP16 dense", value: (p) => (p.specs.compute.fp16TensorTflops ? `${fmtNum(p.specs.compute.fp16TensorTflops)} TF` : "—"), sort: (p) => p.specs.compute.fp16TensorTflops, align: "right" },
    { key: "power", label: "Power", value: (p) => fmtW(p.specs.boardPowerW), sort: (p) => p.specs.boardPowerW, align: "right" },
    { key: "ff", label: "Form", value: (p) => (p.specs.formFactor === "PCIe" ? `PCIe ${p.specs.pcieGen} · ${p.specs.slotWidth}-slot` : p.specs.formFactor) },
    { key: "cooling", label: "Cooling", value: (p) => p.specs.cooling },
  ],
  facets: [
    { key: "line", label: "Line", kind: "enum", get: (p) => p.specs.line },
    { key: "vendor", label: "Vendor", kind: "enum", get: (p) => p.manufacturer },
    { key: "ff", label: "Form factor", kind: "enum", get: (p) => p.specs.formFactor },
    { key: "cooling", label: "Cooling", kind: "enum", get: (p) => p.specs.cooling },
    { key: "vram", label: "Memory", kind: "range", get: (p) => p.specs.memoryGB, unit: "GB" },
    { key: "power", label: "Board power", kind: "range", get: (p) => p.specs.boardPowerW, unit: "W" },
  ],
};

const STORAGE: Typed<"storage"> = {
  columns: [
    { key: "cap", label: "Capacity", value: (p) => fmtTB(p.specs.capacityTB), sort: (p) => p.specs.capacityTB, align: "right" },
    { key: "iface", label: "Interface", value: (p) => p.specs.interfaceDetail },
    { key: "ff", label: "Form factor", value: (p) => p.specs.formFactor, sort: (p) => p.specs.formFactor },
    { key: "kind", label: "Type", value: (p) => (p.specs.kind === "HDD" ? `HDD ${p.specs.rpm ? `${p.specs.rpm / 1000}K` : ""}` : "SSD") },
    { key: "seq", label: "Seq. read", value: (p) => (p.specs.seqReadMBs ? `${fmtNum(p.specs.seqReadMBs)} MB/s` : "—"), sort: (p) => p.specs.seqReadMBs, align: "right" },
    { key: "end", label: "Endurance", value: (p) => (p.specs.enduranceDwpd ? `${p.specs.enduranceDwpd} DWPD` : p.specs.workloadTbYr ? `${p.specs.workloadTbYr} TB/yr` : "—") },
  ],
  facets: [
    { key: "kind", label: "Type", kind: "enum", get: (p) => p.specs.kind },
    { key: "iface", label: "Interface", kind: "enum", get: (p) => p.specs.interface },
    { key: "ff", label: "Form factor", kind: "enum", get: (p) => p.specs.formFactor },
    { key: "segment", label: "Segment", kind: "enum", get: (p) => p.specs.segment },
    { key: "cap", label: "Capacity", kind: "range", get: (p) => p.specs.capacityTB, unit: "TB" },
  ],
};

const PSU: Typed<"psu"> = {
  columns: [
    { key: "w", label: "Wattage", value: (p) => fmtW(p.specs.wattage), sort: (p) => p.specs.wattage, align: "right" },
    { key: "ff", label: "Form factor", value: (p) => p.specs.formFactor },
    { key: "eff", label: "Efficiency", value: (p) => p.specs.efficiency.replace("80 PLUS ", "") },
    { key: "low", label: "At 100–127 V", value: (p) => { const b = p.specs.outputByInput.find((x) => x.minV <= 115 && x.maxV >= 115); return p.specs.outputByInput.length === 0 ? fmtW(p.specs.wattage) : b ? fmtW(b.watts) : "Not supported"; } },
    { key: "family", label: "Module family", value: (p) => p.specs.moduleFamily ?? "—" },
  ],
  facets: [
    { key: "ff", label: "Form factor", kind: "enum", get: (p) => p.specs.formFactor },
    { key: "eff", label: "Efficiency", kind: "enum", get: (p) => p.specs.efficiency },
    { key: "w", label: "Wattage", kind: "range", get: (p) => p.specs.wattage, unit: "W" },
  ],
};

const CHASSIS: Typed<"chassis"> = {
  columns: [
    { key: "type", label: "Type", value: (p) => (p.specs.rackUnits && p.specs.type !== `${p.specs.rackUnits}U` ? `${p.specs.type} (${p.specs.rackUnits}U)` : p.specs.type) },
    { key: "mb", label: "Boards", value: (p) => (p.specs.bladeOnly ? "Vendor sleds" : p.specs.motherboard.formFactors.slice(0, 3).join(", ")) },
    { key: "bays", label: "Drive bays", value: (p) => p.specs.bays.filter((b) => b.formFactor !== '5.25"').map((b) => `${b.count}× ${b.formFactor}`).join(", ") || "—", sort: (p) => p.specs.bays.reduce((n, b) => n + (b.formFactor === '5.25"' ? 0 : b.count), 0), align: "right" },
    { key: "slots", label: "Slots", value: (p) => (p.specs.bladeOnly ? "—" : `${p.specs.expansionSlots}${p.specs.slotHeight === "low-profile" ? " LP" : ""}`), sort: (p) => p.specs.expansionSlots, align: "right" },
    { key: "psu", label: "PSU", value: (p) => (p.specs.psu.included ? `${p.specs.psu.included.count}× ${p.specs.psu.included.wattage} W incl.` : p.specs.psu.formFactors.join("/") || "—") },
  ],
  facets: [
    { key: "type", label: "Type", kind: "enum", get: (p) => p.specs.type },
    { key: "mb", label: "Board support", kind: "enum", get: (p) => p.specs.motherboard.formFactors },
    { key: "gpu", label: "Passive GPU airflow", kind: "enum", get: (p) => (p.specs.gpu.passiveAirflow === "qualified" ? "Qualified" : p.specs.gpu.passiveAirflow === "possible" ? "Possible" : "None") },
  ],
};

const COOLER: Typed<"cooler"> = {
  columns: [
    { key: "type", label: "Type", value: (p) => p.specs.type },
    { key: "sockets", label: "Sockets", value: (p) => p.specs.sockets.join(", ") || "—" },
    { key: "tdp", label: "TDP rating", value: (p) => (p.specs.maxTdpW ? fmtW(p.specs.maxTdpW) : "—"), sort: (p) => p.specs.maxTdpW, align: "right" },
    { key: "height", label: "Height", value: (p) => (p.specs.heightMm ? `${p.specs.heightMm} mm` : "—"), sort: (p) => p.specs.heightMm, align: "right" },
    { key: "rack", label: "Rack", value: (p) => (p.specs.minRackUnits ? `${p.specs.minRackUnits}U+` : "—") },
  ],
  facets: [
    { key: "type", label: "Type", kind: "enum", get: (p) => p.specs.type },
    { key: "socket", label: "Socket", kind: "enum", get: (p) => p.specs.sockets },
  ],
};

const NETWORK: Typed<"network"> = {
  columns: [
    { key: "ports", label: "Ports", value: (p) => `${p.specs.ports}× ${fmtGbps(p.specs.portSpeedGbps)}`, sort: (p) => p.specs.portSpeedGbps, align: "right" },
    { key: "proto", label: "Protocol", value: (p) => p.specs.protocol + (p.specs.vpi ? " / Eth" : "") },
    { key: "port", label: "Connector", value: (p) => p.specs.portType },
    { key: "pcie", label: "Host", value: (p) => `PCIe ${p.specs.pcieGen} x${p.specs.pcieLanes}` },
    { key: "ctrl", label: "Controller", value: (p) => p.specs.controller ?? "—" },
  ],
  facets: [
    { key: "proto", label: "Protocol", kind: "enum", get: (p) => p.specs.protocol },
    { key: "speed", label: "Port speed", kind: "enum", get: (p) => fmtGbps(p.specs.portSpeedGbps) },
    { key: "port", label: "Connector", kind: "enum", get: (p) => p.specs.portType },
    { key: "vendor", label: "Vendor", kind: "enum", get: (p) => p.manufacturer },
  ],
};

const ACCESSORY: Typed<"accessory"> = {
  columns: [
    { key: "kind", label: "Kind", value: (p) => p.specs.kind },
    { key: "host", label: "Host", value: (p) => (p.specs.requiresSlot ? (p.specs.pcieLanes ? `PCIe ${p.specs.pcieGen} x${p.specs.pcieLanes}` : "Slot power") : "—") },
    { key: "detail", label: "Details", value: (p) => {
      const s = p.specs;
      if (s.switch) return s.switch.ports.map((x) => `${x.count}× ${fmtGbps(x.speedGbps)}`).join(" + ");
      if (s.rack) return `${s.rack.units}U, ≤${s.rack.maxDepthMm} mm`;
      if (s.internalPorts) return `${s.internalPorts} ports ${s.protocols.join("/")}`;
      if (s.m2Slots) return `${s.m2Slots}× M.2`;
      if (s.bmcHeader) return `${s.bmcHeader} header`;
      return "—";
    } },
  ],
  facets: [
    { key: "kind", label: "Kind", kind: "enum", get: (p) => p.specs.kind },
    { key: "vendor", label: "Manufacturer", kind: "enum", get: (p) => p.manufacturer },
  ],
};

const CONFIG = {
  cpu: CPU,
  motherboard: BOARD,
  memory: MEMORY,
  gpu: GPU,
  storage: STORAGE,
  psu: PSU,
  chassis: CHASSIS,
  cooler: COOLER,
  network: NETWORK,
  accessory: ACCESSORY,
} as const;

export function columnsFor(category: CategoryKey): Column[] {
  return CONFIG[category].columns as unknown as Column[];
}

const MANUFACTURER_FACET: Facet = { key: "mfg", label: "Manufacturer", kind: "enum", get: (p) => p.manufacturer };

export function facetsFor(category: CategoryKey): Facet[] {
  const own = CONFIG[category].facets as unknown as Facet[];
  return own.some((f) => f.key === "vendor") ? own : [MANUFACTURER_FACET, ...own];
}

/** One-line summary of a product's key specs (first four table columns). */
export function keySpecs(p: AnyProduct): string {
  return columnsFor(p.category)
    .slice(0, 4)
    .map((c) => c.value(p))
    .filter((v) => v && v !== "—")
    .join(" · ");
}
