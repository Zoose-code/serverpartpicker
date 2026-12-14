import type { CategoryKey } from "./enums";

export interface CategoryMeta {
  key: CategoryKey;
  /** URL segment under /parts. */
  slug: string;
  label: string;
  singular: string;
  description: string;
  /** Builder row label and whether a build normally needs one. */
  builderLabel: string;
  essential: boolean;
  /** Upper bound on a single line item's quantity. */
  maxQuantity: number;
}

export const CATEGORIES: CategoryMeta[] = [
  { key: "cpu", slug: "cpus", label: "CPUs", singular: "CPU", builderLabel: "CPU", essential: true, maxQuantity: 2, description: "AMD EPYC, Threadripper, Intel Xeon and Core processors with socket, memory and PCIe capabilities." },
  { key: "motherboard", slug: "motherboards", label: "Motherboards", singular: "Motherboard", builderLabel: "Motherboard", essential: true, maxQuantity: 1, description: "Single- and dual-socket server and workstation boards with slot layouts, memory topology and BMC details." },
  { key: "memory", slug: "memory", label: "Memory", singular: "Memory module", builderLabel: "Memory", essential: true, maxQuantity: 48, description: "DDR4/DDR5 RDIMM, LRDIMM, 3DS, MRDIMM and ECC UDIMM modules. Module types are not interchangeable." },
  { key: "gpu", slug: "gpus", label: "GPUs & accelerators", singular: "GPU / accelerator", builderLabel: "GPU / Accelerator", essential: false, maxQuantity: 10, description: "Data-center, professional and consumer GPUs with VRAM, bandwidth, power, cooling and dimensions." },
  { key: "storage", slug: "storage", label: "Storage", singular: "Drive", builderLabel: "Storage", essential: true, maxQuantity: 60, description: "SATA/SAS HDDs and SSDs, U.2/U.3, EDSFF and M.2 NVMe drives." },
  { key: "psu", slug: "power-supplies", label: "Power supplies", singular: "Power supply", builderLabel: "Power supply", essential: true, maxQuantity: 4, description: "ATX, SFX and redundant server PSU modules with input-voltage-dependent output." },
  { key: "chassis", slug: "chassis", label: "Chassis", singular: "Chassis", builderLabel: "Chassis", essential: true, maxQuantity: 1, description: "Towers, 1U–4U rackmount, GPU server chassis and blade enclosures." },
  { key: "cooler", slug: "cooling", label: "Cooling", singular: "Cooler", builderLabel: "CPU cooler / fans", essential: true, maxQuantity: 12, description: "Server heatsinks, tower coolers, AIOs and fans with socket and rack-height ratings." },
  { key: "network", slug: "networking", label: "Networking", singular: "Network adapter", builderLabel: "Network adapter", essential: false, maxQuantity: 8, description: "1 GbE to 400 Gb/s Ethernet, InfiniBand and Fibre Channel adapters." },
  { key: "accessory", slug: "accessories", label: "Controllers & accessories", singular: "Accessory", builderLabel: "Controllers & accessories", essential: false, maxQuantity: 8, description: "RAID controllers, HBAs, SAS expanders, BMC modules, risers, NVMe adapters, switches and racks." },
];

export const CATEGORY_BY_KEY = Object.fromEntries(CATEGORIES.map((c) => [c.key, c])) as Record<CategoryKey, CategoryMeta>;
export const CATEGORY_BY_SLUG = Object.fromEntries(CATEGORIES.map((c) => [c.slug, c])) as Record<string, CategoryMeta | undefined>;

/** Prisma enum value for a category key. */
export const toDbCategory = (key: CategoryKey) => key.toUpperCase() as Uppercase<CategoryKey>;
export const fromDbCategory = (value: string) => value.toLowerCase() as CategoryKey;

export const AVAILABILITY_LABELS: Record<string, string> = {
  IN_STOCK: "In stock",
  LIMITED: "Limited",
  BACKORDER: "Backorder",
  OUT_OF_STOCK: "Out of stock",
  DISCONTINUED: "Discontinued / EOL",
  UNKNOWN: "Unknown",
};

export const SPEC_STATUS_LABELS = {
  CROSS_CHECKED: { label: "Cross-checked", description: "Key specifications were checked against at least two independent sources, including the manufacturer." },
  COMPILED: { label: "Compiled", description: "Specifications compiled from the manufacturer's published data." },
  INCOMPLETE: { label: "Incomplete", description: "Some specifications are not published or could not be verified; unknown values are left blank and the compatibility engine warns instead of guessing." },
} as const;
