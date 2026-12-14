/**
 * Shared hardware vocabulary. Every value used by the spec schemas and the
 * compatibility engine is enumerated here so typos become type errors.
 */

export const CATEGORY_KEYS = [
  "cpu",
  "motherboard",
  "memory",
  "gpu",
  "storage",
  "psu",
  "chassis",
  "cooler",
  "network",
  "accessory",
] as const;
export type CategoryKey = (typeof CATEGORY_KEYS)[number];

export const SOCKETS = [
  "SP3",
  "SP5",
  "SP6",
  "sTR5",
  "AM5",
  "LGA1700",
  "LGA1851",
  "LGA4677",
  "LGA4710",
  "LGA7529",
] as const;
export type Socket = (typeof SOCKETS)[number];

/**
 * Platform families. Two CPUs can share a socket and still need different
 * chipsets or firmware (e.g. Xeon W-3400 vs Xeon Scalable on LGA4677), so
 * boards declare support per family, not per socket.
 */
export const CPU_FAMILIES = {
  "epyc-7002": { label: "AMD EPYC 7002 (Rome)", vendor: "AMD" },
  "epyc-7003": { label: "AMD EPYC 7003 (Milan)", vendor: "AMD" },
  "epyc-9004": { label: "AMD EPYC 9004 (Genoa / Genoa-X / Bergamo)", vendor: "AMD" },
  "epyc-9005": { label: "AMD EPYC 9005 (Turin)", vendor: "AMD" },
  "epyc-4004": { label: "AMD EPYC 4004", vendor: "AMD" },
  "ryzen-7000": { label: "AMD Ryzen 7000 (desktop)", vendor: "AMD" },
  "tr-pro-7000wx": { label: "AMD Ryzen Threadripper PRO 7000 WX", vendor: "AMD" },
  "tr-pro-9000wx": { label: "AMD Ryzen Threadripper PRO 9000 WX", vendor: "AMD" },
  "tr-7000": { label: "AMD Ryzen Threadripper 7000", vendor: "AMD" },
  "xeon-sp-4": { label: "4th Gen Intel Xeon Scalable (Sapphire Rapids)", vendor: "Intel" },
  "xeon-sp-5": { label: "5th Gen Intel Xeon Scalable (Emerald Rapids)", vendor: "Intel" },
  "xeon-6-6900": { label: "Intel Xeon 6900-series (Granite Rapids-AP)", vendor: "Intel" },
  "xeon-6-6700": { label: "Intel Xeon 6700/6500-series", vendor: "Intel" },
  "xeon-w-3400": { label: "Intel Xeon W-3400", vendor: "Intel" },
  "xeon-w-2400": { label: "Intel Xeon W-2400", vendor: "Intel" },
  "xeon-e-2400": { label: "Intel Xeon E-2400", vendor: "Intel" },
  "core-14": { label: "Intel Core 12th–14th Gen", vendor: "Intel" },
} as const;
export type CpuFamily = keyof typeof CPU_FAMILIES;
export const CPU_FAMILY_KEYS = Object.keys(CPU_FAMILIES) as [CpuFamily, ...CpuFamily[]];

export const CPU_LINES = [
  "AMD EPYC",
  "AMD EPYC Embedded",
  "AMD Ryzen Threadripper PRO",
  "AMD Ryzen Threadripper",
  "Intel Xeon Scalable",
  "Intel Xeon 6",
  "Intel Xeon W",
  "Intel Xeon E",
  "Intel Core",
] as const;
export type CpuLine = (typeof CPU_LINES)[number];

export const MEMORY_GENERATIONS = ["DDR4", "DDR5"] as const;
export type MemoryGeneration = (typeof MEMORY_GENERATIONS)[number];

/** Module (load) types. These are never interchangeable unless a platform lists both. */
export const MODULE_TYPES = [
  "UDIMM",
  "RDIMM",
  "LRDIMM",
  "3DS-RDIMM",
  "3DS-LRDIMM",
  "MRDIMM",
  "SODIMM",
] as const;
export type ModuleType = (typeof MODULE_TYPES)[number];

export const MODULE_TYPE_LABELS: Record<ModuleType, string> = {
  UDIMM: "Unbuffered DIMM (UDIMM)",
  RDIMM: "Registered DIMM (RDIMM)",
  LRDIMM: "Load-Reduced DIMM (LRDIMM)",
  "3DS-RDIMM": "3DS Registered DIMM",
  "3DS-LRDIMM": "3DS Load-Reduced DIMM",
  MRDIMM: "Multiplexed-Rank DIMM (MRDIMM)",
  SODIMM: "SO-DIMM",
};

export const BOARD_FORM_FACTORS = [
  "Mini-ITX",
  "Micro-ATX",
  "ATX",
  "CEB",
  "E-ATX",
  "SSI-EEB",
  "EE-ATX",
  "Proprietary",
] as const;
export type BoardFormFactor = (typeof BOARD_FORM_FACTORS)[number];

export const PCIE_GENS = [3, 4, 5] as const;
export type PcieGen = (typeof PCIE_GENS)[number];

/** Approximate usable bandwidth per lane per direction, GB/s (after line coding). */
export const PCIE_GBPS_PER_LANE: Record<number, number> = {
  2: 0.5,
  3: 0.985,
  4: 1.969,
  5: 3.938,
};

export const POWER_CONNECTORS = ["12V-2x6", "PCIe 8-pin", "PCIe 6-pin", "EPS 8-pin"] as const;
export type PowerConnector = (typeof POWER_CONNECTORS)[number];

export const DRIVE_FORM_FACTORS = [
  '3.5"',
  '2.5"',
  "M.2 2242",
  "M.2 2280",
  "M.2 22110",
  "E1.S",
  "E3.S",
  "AIC",
] as const;
export type DriveFormFactor = (typeof DRIVE_FORM_FACTORS)[number];

export const STORAGE_INTERFACES = ["SATA", "SAS", "NVMe"] as const;
export type StorageInterface = (typeof STORAGE_INTERFACES)[number];

export const PSU_FORM_FACTORS = ["ATX", "SFX", "SFX-L", "Redundant module"] as const;
export type PsuFormFactor = (typeof PSU_FORM_FACTORS)[number];

export const EFFICIENCY_RATINGS = ["80 PLUS Gold", "80 PLUS Platinum", "80 PLUS Titanium"] as const;
export type EfficiencyRating = (typeof EFFICIENCY_RATINGS)[number];

export const CHASSIS_TYPES = [
  "Tower",
  "1U",
  "2U",
  "3U",
  "4U",
  "GPU server",
  "Blade enclosure",
] as const;
export type ChassisType = (typeof CHASSIS_TYPES)[number];

export const COOLER_TYPES = [
  "Tower air",
  "Server active heatsink",
  "Server passive heatsink",
  "AIO liquid",
  "Custom loop block",
  "Fan",
] as const;
export type CoolerType = (typeof COOLER_TYPES)[number];

export const NIC_PROTOCOLS = ["Ethernet", "InfiniBand", "Fibre Channel"] as const;
export type NicProtocol = (typeof NIC_PROTOCOLS)[number];

export const PORT_TYPES = [
  "RJ45",
  "SFP+",
  "SFP28",
  "SFP56",
  "QSFP+",
  "QSFP28",
  "QSFP56",
  "QSFP112",
  "OSFP",
  "LC (FC SFP+)",
] as const;
export type PortType = (typeof PORT_TYPES)[number];

export const ACCESSORY_KINDS = [
  "RAID controller",
  "HBA",
  "SAS expander",
  "BMC module",
  "PCIe riser",
  "NVMe adapter",
  "Network switch",
  "Rack",
] as const;
export type AccessoryKind = (typeof ACCESSORY_KINDS)[number];

export const GPU_LINES = [
  "NVIDIA GeForce",
  "NVIDIA RTX Professional",
  "NVIDIA RTX PRO",
  "NVIDIA Data Center",
  "AMD Radeon",
  "AMD Radeon PRO",
  "AMD Instinct",
  "Intel Data Center GPU",
] as const;
export type GpuLine = (typeof GPU_LINES)[number];
