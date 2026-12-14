import { z } from "zod";
import {
  ACCESSORY_KINDS,
  BOARD_FORM_FACTORS,
  CHASSIS_TYPES,
  COOLER_TYPES,
  CPU_FAMILY_KEYS,
  CPU_LINES,
  DRIVE_FORM_FACTORS,
  EFFICIENCY_RATINGS,
  GPU_LINES,
  MEMORY_GENERATIONS,
  MODULE_TYPES,
  NIC_PROTOCOLS,
  PORT_TYPES,
  POWER_CONNECTORS,
  PSU_FORM_FACTORS,
  SOCKETS,
  STORAGE_INTERFACES,
  type CategoryKey,
} from "./enums";

/**
 * Convention: a field that is `null` means "not published / unknown". The
 * compatibility engine must never treat null as a pass; it reports a warning
 * explaining that the value could not be verified.
 */

const gen = z.union([z.literal(2), z.literal(3), z.literal(4), z.literal(5)]);
const laneCount = z.union([z.literal(1), z.literal(2), z.literal(4), z.literal(8), z.literal(16)]);
const pos = z.number().positive();
const nonNeg = z.number().min(0);

// ---------------------------------------------------------------------------
// CPU
// ---------------------------------------------------------------------------
export const cpuSpecsSchema = z.object({
  line: z.enum(CPU_LINES),
  family: z.enum(CPU_FAMILY_KEYS),
  socket: z.enum(SOCKETS),
  codename: z.string(),
  architecture: z.string(),
  cores: z.number().int().positive(),
  threads: z.number().int().positive(),
  coreConfig: z.string().nullable(),
  baseClockGhz: pos,
  boostClockGhz: pos.nullable(),
  l3CacheMb: pos.nullable(),
  tdpW: z.number().int().positive(),
  cTdpW: z.object({ min: pos, max: pos }).nullable(),
  /** 1 for single-socket-only SKUs such as EPYC "P" parts. */
  maxSockets: z.number().int().min(1).max(8),
  interSocketLink: z.string().nullable(),
  memory: z.object({
    generation: z.enum(MEMORY_GENERATIONS),
    channels: z.number().int().positive(),
    types: z.array(z.enum(MODULE_TYPES)).min(1),
    maxSpeedMT: z.number().int().positive(),
    mrdimmSpeedMT: z.number().int().positive().nullable(),
    /** Maximum supported capacity per socket. Null = not published. */
    maxCapacityGB: z.number().int().positive().nullable(),
    ecc: z.enum(["supported", "unsupported"]),
  }),
  pcie: z.object({
    gen,
    /** CPU lanes of the primary generation available in a single-socket system. */
    lanes: z.number().int().positive(),
    secondaryGen: gen.nullable(),
    secondaryLanes: z.number().int().nullable(),
    /** Total platform lanes in a 2-socket configuration, if published. */
    lanes2P: z.number().int().nullable(),
    note: z.string().nullable(),
  }),
  /** null = unknown, "" never used. Use { present: false } for no iGPU. */
  integratedGraphics: z.object({ present: z.boolean().nullable(), name: z.string().nullable() }),
  instructionSets: z.array(z.string()),
});
export type CpuSpecs = z.infer<typeof cpuSpecsSchema>;

// ---------------------------------------------------------------------------
// Motherboard
// ---------------------------------------------------------------------------
export const pcieSlotSchema = z.object({
  id: z.string(),
  label: z.string(),
  physical: laneCount,
  lanes: laneCount,
  gen,
  /** Socket index the slot is wired to (0 = CPU1, 1 = CPU2); null = chipset. */
  cpu: z.number().int().min(0).max(1).nullable(),
  /** Physical position counted from the CPU side (1 = closest). Null if unknown. */
  position: z.number().int().positive().nullable(),
  /**
   * Id of the slot this one borrows lanes from (x16 or x8/x8 designs). When
   * both are populated the partner loses this slot's lanes.
   */
  sharedWith: z.string().nullable(),
  note: z.string().nullable(),
});
export type PcieSlot = z.infer<typeof pcieSlotSchema>;

export const m2SlotSchema = z.object({
  id: z.string(),
  gen,
  lanes: laneCount,
  lengths: z.array(z.number().int()).min(1),
  interfaces: z.array(z.enum(["NVMe", "SATA"])).min(1),
  cpu: z.number().int().min(0).max(1).nullable(),
});
export type M2Slot = z.infer<typeof m2SlotSchema>;

export const nvmeConnectorSchema = z.object({
  type: z.string(),
  count: z.number().int().positive(),
  lanesEach: laneCount,
  gen,
  /** Hybrid connectors can alternatively break out to SATA ports. */
  sataPortsEach: z.number().int().min(0),
  cpu: z.number().int().min(0).max(1).nullable(),
});
export type NvmeConnector = z.infer<typeof nvmeConnectorSchema>;

export const motherboardSpecsSchema = z.object({
  socket: z.enum(SOCKETS),
  sockets: z.union([z.literal(1), z.literal(2)]),
  chipset: z.string().nullable(),
  cpuSupport: z
    .array(
      z.object({
        family: z.enum(CPU_FAMILY_KEYS),
        /** "unverified": vendor support for this family could not be confirmed. */
        status: z.enum(["supported", "bios-update", "board-revision", "limited", "unverified"]),
        requirement: z.string().nullable(),
        note: z.string().nullable(),
      }),
    )
    .min(1),
  maxCpuTdpW: pos.nullable(),
  formFactor: z.enum(BOARD_FORM_FACTORS),
  widthIn: pos,
  depthIn: pos,
  memory: z.object({
    generation: z.enum(MEMORY_GENERATIONS),
    types: z.array(z.enum(MODULE_TYPES)).min(1),
    slots: z.number().int().positive(),
    /** Memory channels wired per socket. May be lower than the CPU supports. */
    channelsPerSocket: z.number().int().positive(),
    dimmsPerChannel: z.union([z.literal(1), z.literal(2)]),
    /** Null = not published (the CPU limit is still checked). */
    maxCapacityGB: z.number().int().positive().nullable(),
    maxModuleGB: z.array(z.object({ type: z.enum(MODULE_TYPES), gb: z.number().int().positive() })),
    ecc: z.enum(["required", "supported", "unsupported"]),
    speeds: z.array(
      z.object({
        families: z.array(z.enum(CPU_FAMILY_KEYS)).nullable(),
        /** Module types this limit applies to (null = all). */
        types: z.array(z.enum(MODULE_TYPES)).nullable(),
        dpc: z.union([z.literal(1), z.literal(2)]),
        maxMT: z.number().int().positive(),
        note: z.string().nullable(),
      }),
    ),
  }),
  pcieSlots: z.array(pcieSlotSchema),
  /** True when slot positions/spacing are documented, enabling multi-slot card blocking checks. */
  slotLayoutKnown: z.boolean(),
  m2Slots: z.array(m2SlotSchema),
  nvmeConnectors: z.array(nvmeConnectorSchema),
  sataPorts: z.number().int().min(0),
  sasPorts: z.number().int().min(0),
  networking: z.array(
    z.object({
      ports: z.number().int().positive(),
      speedGbps: pos,
      connector: z.enum(PORT_TYPES),
      controller: z.string().nullable(),
    }),
  ),
  bmc: z
    .object({
      controller: z.string(),
      dedicatedPort: z.boolean(),
      ipmi: z.boolean(),
      redfish: z.boolean().nullable(),
    })
    .nullable(),
  /** Header for an optional BMC add-on module (e.g. ASUS ASMB11-iKVM). */
  bmcModuleHeader: z.string().nullable(),
  /** eps8 null = connector count not published. */
  power: z.object({ atx24: z.boolean(), eps8: z.number().int().min(0).nullable() }),
  bifurcation: z.boolean().nullable(),
  includedCooling: z.string().nullable(),
});
export type MotherboardSpecs = z.infer<typeof motherboardSpecsSchema>;

// ---------------------------------------------------------------------------
// Memory
// ---------------------------------------------------------------------------
export const memorySpecsSchema = z.object({
  generation: z.enum(MEMORY_GENERATIONS),
  moduleType: z.enum(MODULE_TYPES),
  capacityGB: z.number().int().positive(),
  speedMT: z.number().int().positive(),
  ecc: z.boolean(),
  ranks: z.union([z.literal(1), z.literal(2), z.literal(4), z.literal(8)]),
  organization: z.enum(["x4", "x8", "x16"]).nullable(),
  rankLabel: z.string(),
  voltage: pos,
  casLatency: z.number().int().positive().nullable(),
  /** DDR5 RDIMM ECC layout (EC8 = 10 x4 devices per rank side, EC4 = 9). */
  eccLayout: z.enum(["EC4", "EC8"]).nullable(),
});
export type MemorySpecs = z.infer<typeof memorySpecsSchema>;

// ---------------------------------------------------------------------------
// GPU / accelerator
// ---------------------------------------------------------------------------
export const gpuSpecsSchema = z.object({
  line: z.enum(GPU_LINES),
  architecture: z.string(),
  /** PCIe add-in card, or a mezzanine module that needs a vendor baseboard. */
  formFactor: z.enum(["PCIe", "SXM5", "OAM"]),
  memoryGB: pos,
  memoryType: z.string(),
  memoryBusBits: z.number().int().positive().nullable(),
  memoryBandwidthGBs: pos,
  eccMemory: z.boolean().nullable(),
  boardPowerW: z.number().int().positive(),
  boardPowerMaxW: z.number().int().positive().nullable(),
  pcieGen: gen,
  pcieLanes: laneCount,
  slotWidth: pos,
  lengthMm: pos.nullable(),
  heightMm: pos.nullable(),
  fullHeight: z.boolean(),
  lowProfileBracket: z.boolean(),
  cooling: z.enum(["passive", "blower", "axial", "flow-through"]),
  /** null = not published; the engine warns rather than assuming. */
  powerConnectors: z
    .array(z.object({ type: z.enum(POWER_CONNECTORS), count: z.number().int().positive() }))
    .nullable(),
  powerConnectorLocation: z.enum(["top", "rear", "none"]).nullable(),
  multiGpu: z.object({
    interconnect: z.string().nullable(),
    maxLinked: z.number().int().nullable(),
    bandwidthGBs: pos.nullable(),
    note: z.string().nullable(),
  }),
  compute: z.object({
    fp64Tflops: pos.nullable(),
    fp32Tflops: pos.nullable(),
    /** Dense (non-sparse) FP16/BF16 tensor throughput. */
    fp16TensorTflops: pos.nullable(),
    /** Dense FP8 tensor throughput. */
    fp8TensorTflops: pos.nullable(),
    /** Vendor headline AI figure, as published (often sparse / low precision). */
    peakAi: z
      .object({ value: pos, unit: z.enum(["TFLOPS", "TOPS"]), precision: z.string(), sparse: z.boolean() })
      .nullable(),
    note: z.string().nullable(),
  }),
  displayOutputs: z.number().int().min(0),
  virtualization: z.string().nullable(),
});
export type GpuSpecs = z.infer<typeof gpuSpecsSchema>;

// ---------------------------------------------------------------------------
// Storage
// ---------------------------------------------------------------------------
export const storageSpecsSchema = z.object({
  kind: z.enum(["HDD", "SSD"]),
  interface: z.enum(STORAGE_INTERFACES),
  interfaceDetail: z.string(),
  pcieGen: gen.nullable(),
  pcieLanes: laneCount.nullable(),
  formFactor: z.enum(DRIVE_FORM_FACTORS),
  connector: z.enum(["SATA", "SAS", "U.2", "U.3", "M.2 M-key", "EDSFF", "PCIe slot"]),
  heightMm: pos.nullable(),
  capacityTB: pos,
  seqReadMBs: pos.nullable(),
  seqWriteMBs: pos.nullable(),
  randReadKIops: pos.nullable(),
  randWriteKIops: pos.nullable(),
  enduranceDwpd: pos.nullable(),
  enduranceTbw: pos.nullable(),
  workloadTbYr: pos.nullable(),
  rpm: z.number().int().positive().nullable(),
  cacheMB: pos.nullable(),
  powerActiveW: pos.nullable(),
  /** Power-loss protection. */
  plp: z.boolean().nullable(),
  nand: z.string().nullable(),
  segment: z.enum(["enterprise", "datacenter", "consumer", "nas"]),
});
export type StorageSpecs = z.infer<typeof storageSpecsSchema>;

// ---------------------------------------------------------------------------
// Power supply
// ---------------------------------------------------------------------------
export const outputByInputSchema = z.array(
  z.object({ minV: pos, maxV: pos, watts: z.number().int().positive() }),
);

export const psuSpecsSchema = z.object({
  formFactor: z.enum(PSU_FORM_FACTORS),
  /** For redundant modules: the chassis family they slot into. */
  moduleFamily: z.string().nullable(),
  wattage: z.number().int().positive(),
  /** Output limits by input voltage band. Empty = full rating across 100–240 V. */
  outputByInput: outputByInputSchema,
  efficiency: z.enum(EFFICIENCY_RATINGS),
  atxVersion: z.string().nullable(),
  modular: z.enum(["full", "semi", "none", "n/a"]),
  connectors: z
    .object({
      atx24: z.number().int().min(0),
      eps8: z.number().int().min(0),
      pcie8: z.number().int().min(0),
      h12v2x6: z.number().int().min(0),
      sata: z.number().int().min(0).nullable(),
      molex: z.number().int().min(0).nullable(),
    })
    .nullable(),
  lengthMm: pos.nullable(),
  atxBracketIncluded: z.boolean(),
});
export type PsuSpecs = z.infer<typeof psuSpecsSchema>;

// ---------------------------------------------------------------------------
// Chassis
// ---------------------------------------------------------------------------
export const chassisSpecsSchema = z.object({
  type: z.enum(CHASSIS_TYPES),
  rackUnits: z.number().int().positive().nullable(),
  /** Blade/modular enclosures accept vendor compute sleds only. */
  bladeOnly: z.boolean(),
  motherboard: z.object({
    formFactors: z.array(z.enum(BOARD_FORM_FACTORS)),
    maxWidthIn: pos.nullable(),
    maxDepthIn: pos.nullable(),
  }),
  bays: z.array(
    z.object({
      formFactor: z.enum(['3.5"', '2.5"', '5.25"', "E1.S", "E3.S"]),
      count: z.number().int().positive(),
      hotSwap: z.boolean(),
      interfaces: z.array(z.enum(STORAGE_INTERFACES)),
      /** 3.5" bays whose trays/brackets also mount 2.5" drives. */
      accepts25: z.boolean(),
      note: z.string().nullable(),
    }),
  ),
  backplane: z
    .object({
      type: z.enum(["direct-attach", "expander"]),
      connectors: z.string().nullable(),
      nvmeBays: z.number().int().min(0),
    })
    .nullable(),
  expansionSlots: z.number().int().min(0),
  slotHeight: z.enum(["full-height", "low-profile"]),
  maxGpuLengthMm: pos.nullable(),
  maxCoolerHeightMm: pos.nullable(),
  gpu: z.object({
    maxDoubleWidth: z.number().int().min(0).nullable(),
    /** Whether the chassis provides the forced airflow passive accelerators need. */
    passiveAirflow: z.enum(["qualified", "possible", "none"]),
  }),
  psu: z.object({
    formFactors: z.array(z.enum(PSU_FORM_FACTORS)),
    moduleFamily: z.string().nullable(),
    bays: z.number().int().min(0),
    maxPsuLengthMm: pos.nullable(),
    included: z
      .object({
        model: z.string(),
        count: z.number().int().positive(),
        wattage: z.number().int().positive(),
        outputByInput: outputByInputSchema,
        efficiency: z.enum(EFFICIENCY_RATINGS),
      })
      .nullable(),
    /** Connectors provided by the chassis power distribution board (redundant PSU chassis). */
    pdbConnectors: z
      .object({ eps8: z.number().int().min(0), pcie8: z.number().int().min(0), h12v2x6: z.number().int().min(0) })
      .nullable(),
  }),
  radiatorSupportMm: z.array(z.number().int().positive()),
  fans: z.string().nullable(),
  depthMm: pos.nullable(),
  airflow: z.enum(["front-to-back", "tower"]),
});
export type ChassisSpecs = z.infer<typeof chassisSpecsSchema>;

// ---------------------------------------------------------------------------
// Cooling
// ---------------------------------------------------------------------------
export const coolerSpecsSchema = z.object({
  type: z.enum(COOLER_TYPES),
  sockets: z.array(z.enum(SOCKETS)),
  maxTdpW: pos.nullable(),
  heightMm: pos.nullable(),
  /** Smallest rack height the cooler is designed for (e.g. 4 for "4U compliant"). Null = tower cooler / not rated. */
  minRackUnits: z.number().int().positive().nullable(),
  fans: z.string().nullable(),
  radiatorMm: z.number().int().positive().nullable(),
  airflowM3h: pos.nullable(),
  fanSizeMm: z.number().int().positive().nullable(),
  maxRpm: z.number().int().positive().nullable(),
});
export type CoolerSpecs = z.infer<typeof coolerSpecsSchema>;

// ---------------------------------------------------------------------------
// Networking
// ---------------------------------------------------------------------------
export const networkSpecsSchema = z.object({
  protocol: z.enum(NIC_PROTOCOLS),
  /** Virtual Protocol Interconnect: port can run InfiniBand or Ethernet. */
  vpi: z.boolean(),
  ports: z.number().int().positive(),
  portSpeedGbps: pos,
  portType: z.enum(PORT_TYPES),
  /** Card-level aggregate limit when lower than ports x speed. */
  maxAggregateGbps: pos.nullable(),
  pcieGen: gen,
  pcieLanes: laneCount,
  controller: z.string().nullable(),
  lowProfileBracket: z.boolean(),
  maxPowerW: pos.nullable(),
  features: z.array(z.string()),
  transceivers: z.string().nullable(),
});
export type NetworkSpecs = z.infer<typeof networkSpecsSchema>;

// ---------------------------------------------------------------------------
// Accessories (RAID/HBA/expanders/BMC/risers/NVMe adapters/switches/racks)
// ---------------------------------------------------------------------------
export const accessorySpecsSchema = z.object({
  kind: z.enum(ACCESSORY_KINDS),
  requiresSlot: z.boolean(),
  pcieGen: gen.nullable(),
  /** 0 for cards that use the slot for power only (e.g. SAS expanders). */
  pcieLanes: z.number().int().min(0).nullable(),
  lowProfileBracket: z.boolean(),
  /** Internal SAS/SATA lanes (HBA/RAID/expander). */
  internalPorts: z.number().int().min(0).nullable(),
  externalPorts: z.number().int().min(0).nullable(),
  connectors: z.string().nullable(),
  protocols: z.array(z.enum(STORAGE_INTERFACES)),
  /** NVMe drives supported in direct-attach mode (tri-mode controllers). */
  maxNvmeDrives: z.number().int().min(0).nullable(),
  maxDevices: z.number().int().min(0).nullable(),
  cacheGB: nonNeg.nullable(),
  raidLevels: z.array(z.string()),
  m2Slots: z.number().int().min(0).nullable(),
  requiresBifurcation: z.boolean(),
  /** BMC module: header it plugs into. */
  bmcHeader: z.string().nullable(),
  switch: z
    .object({
      ports: z.array(z.object({ count: z.number().int().positive(), speedGbps: pos, portType: z.enum(PORT_TYPES) })),
      managed: z.boolean(),
      rackUnits: z.number().int().positive(),
      protocol: z.enum(NIC_PROTOCOLS),
    })
    .nullable(),
  rack: z
    .object({ units: z.number().int().positive(), minDepthMm: pos, maxDepthMm: pos, postType: z.string() })
    .nullable(),
  maxPowerW: pos.nullable(),
});
export type AccessorySpecs = z.infer<typeof accessorySpecsSchema>;

// ---------------------------------------------------------------------------
export const SPEC_SCHEMAS = {
  cpu: cpuSpecsSchema,
  motherboard: motherboardSpecsSchema,
  memory: memorySpecsSchema,
  gpu: gpuSpecsSchema,
  storage: storageSpecsSchema,
  psu: psuSpecsSchema,
  chassis: chassisSpecsSchema,
  cooler: coolerSpecsSchema,
  network: networkSpecsSchema,
  accessory: accessorySpecsSchema,
} satisfies Record<CategoryKey, z.ZodType>;

export type SpecsByCategory = {
  cpu: CpuSpecs;
  motherboard: MotherboardSpecs;
  memory: MemorySpecs;
  gpu: GpuSpecs;
  storage: StorageSpecs;
  psu: PsuSpecs;
  chassis: ChassisSpecs;
  cooler: CoolerSpecs;
  network: NetworkSpecs;
  accessory: AccessorySpecs;
};

export function parseSpecs<C extends CategoryKey>(category: C, raw: unknown): SpecsByCategory[C] {
  return SPEC_SCHEMAS[category].parse(raw) as SpecsByCategory[C];
}

export function safeParseSpecs<C extends CategoryKey>(category: C, raw: unknown) {
  return SPEC_SCHEMAS[category].safeParse(raw);
}
