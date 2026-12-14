import type { CategoryKey } from "@/lib/domain/enums";
import type { AnyProduct } from "@/lib/domain/product";
import type { PcieSlot } from "@/lib/domain/specs";

export type Severity = "pass" | "warn" | "fail";
export type CompatStatus = "compatible" | "warning" | "incompatible";

export type RuleGroup =
  | "platform"
  | "memory"
  | "expansion"
  | "physical"
  | "power"
  | "storage"
  | "cooling"
  | "network"
  | "accelerators";

export const RULE_GROUP_LABELS: Record<RuleGroup, string> = {
  platform: "Platform & CPU",
  memory: "Memory",
  expansion: "PCIe expansion",
  physical: "Physical fit",
  power: "Power",
  storage: "Storage",
  cooling: "Cooling",
  network: "Networking",
  accelerators: "Accelerators",
};

export interface CheckResult {
  ruleId: string;
  group: RuleGroup;
  severity: Severity;
  title: string;
  message: string;
  details?: string[];
  /** Build item ids this result concerns. */
  itemIds: string[];
}

/** Informational context that never changes the compatibility status. */
export interface Note {
  ruleId: string;
  title: string;
  message: string;
  itemIds: string[];
}

export interface BuildItemInput<P extends AnyProduct = AnyProduct> {
  itemId: string;
  product: P;
  quantity: number;
}

export type Item<C extends CategoryKey> = BuildItemInput<Extract<AnyProduct, { category: C }>>;

export interface BuildInput {
  items: BuildItemInput[];
  /** Facility input voltage, used to derate server PSUs. */
  inputVoltage: number;
}

// --- PCIe ---------------------------------------------------------------
export interface CardDemand {
  key: string;
  itemId: string;
  label: string;
  kind: "gpu" | "nic" | "storage" | "accessory";
  /** Edge-connector size the card needs physically. */
  physical: 1 | 4 | 8 | 16;
  lanes: number;
  gen: number;
  /** Expansion-slot positions the card occupies (2 for a dual-slot GPU). */
  thickness: number;
  fullHeight: boolean;
  lowProfileBracket: boolean;
  powerOnly: boolean;
}

export interface SlotAssignment {
  card: CardDemand;
  slot: PcieSlot;
  linkLanes: number;
  linkGen: number;
  bandwidthGBs: number;
  /** Slots this card physically covers because of its thickness. */
  covers: string[];
}

export interface PcieAllocation {
  boardPresent: boolean;
  assignments: SlotAssignment[];
  unplaced: { card: CardDemand; reason: string }[];
  disabledSlots: { slot: PcieSlot; reason: string }[];
  freeSlots: PcieSlot[];
  layoutKnown: boolean;
  lanesUsed: number;
  lanesAvailable: number;
  perCpu: { cpu: number | null; label: string; lanesUsed: number; lanesWired: number }[];
}

// --- Power --------------------------------------------------------------
export interface PowerLine {
  label: string;
  itemId: string | null;
  category: CategoryKey | "platform";
  watts: number;
  basis: string;
}

export interface PsuCapacity {
  /** Rated output at the selected input voltage, all modules combined. */
  totalW: number;
  /** Output that survives one module failing (N+1), or null when not redundant. */
  redundantW: number | null;
  modules: number;
  source: "psu" | "chassis-included" | "none";
  description: string;
  unsupportedInput: string[];
}

export interface PowerEstimate {
  lines: PowerLine[];
  totalW: number;
  cpuW: number;
  gpuW: number;
  /** Load x 1.25, rounded up to 50 W: keeps sustained load near 80 % of capacity. */
  recommendedW: number;
  capacity: PsuCapacity;
}

// --- Memory -------------------------------------------------------------
export interface MemoryConfig {
  modules: number;
  totalGB: number;
  generation: string | null;
  types: string[];
  sockets: number;
  perSocket: number;
  /** Channels usable per socket: min(CPU channels, board channels). */
  channelsPerSocket: number | null;
  populatedChannelsPerSocket: number;
  dpc: number;
  effectiveSpeedMT: number | null;
  speedLimitedBy: string | null;
  /** Theoretical peak: channels x MT/s x 8 bytes, all sockets. */
  peakBandwidthGBs: number | null;
}

// --- Summaries ----------------------------------------------------------
export interface BuildSummary {
  cpuCount: number;
  cores: number;
  threads: number;
  memoryGB: number;
  memoryModules: number;
  memoryChannelsUsed: number;
  memoryChannelsTotal: number;
  memorySpeedMT: number | null;
  memoryBandwidthGBs: number | null;
  gpuCount: number;
  vramGB: number;
  gpuBandwidthGBs: number;
  storageTB: number;
  storageByClass: { nvme: number; sas: number; sata: number; hdd: number };
  driveCount: number;
  networkGbps: number;
  networkPorts: number;
  powerW: number;
  recommendedPsuW: number;
  psuCapacityW: number;
  redundantPsu: boolean;
  pcieLanesUsed: number;
  pcieLanesAvailable: number;
  totalPriceUsd: number;
  pricedItems: number;
  unpricedItems: number;
  allPricesSample: boolean;
}

export interface AiSummary {
  accelerators: number;
  vramGB: number;
  largestVramGB: number;
  aggregateBandwidthGBs: number;
  fp16DenseTflops: number | null;
  fp8DenseTflops: number | null;
  computeComplete: boolean;
  hostLinks: { label: string; slot: string; cpu: number | null; gen: number; lanes: number; bandwidthGBs: number }[];
  totalHostBandwidthGBs: number;
  interconnects: string[];
  gpuPowerW: number;
  systemPowerW: number;
  /** Weights-only parameter capacity estimates in billions (no KV cache / activations). */
  weightsOnly: { perGpuFp16B: number; perGpuFp8B: number; aggregateFp16B: number } | null;
  notes: string[];
}

export interface MissingPart {
  category: CategoryKey;
  reason: string;
}

export interface Evaluation {
  status: CompatStatus;
  counts: Record<Severity, number>;
  results: CheckResult[];
  notes: Note[];
  missing: MissingPart[];
  itemStatus: Record<string, CompatStatus>;
  pcie: PcieAllocation;
  power: PowerEstimate;
  memory: MemoryConfig;
  summary: BuildSummary;
  ai: AiSummary;
}

