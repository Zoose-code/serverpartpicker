import type { GpuSpecs } from "../../src/lib/domain/specs";
import { products, type SeedInput, type Source } from "./types";

type Gpu = SeedInput<"gpu">;

const NV_DC: Source = { label: "NVIDIA data center GPU datasheets", url: "https://www.nvidia.com/en-us/data-center/" };
const NV_PRO: Source = { label: "NVIDIA professional GPU specifications", url: "https://www.nvidia.com/en-us/design-visualization/" };
const NV_GF: Source = { label: "NVIDIA GeForce specifications", url: "https://www.nvidia.com/en-us/geforce/graphics-cards/" };
const AMD_GPU: Source = { label: "AMD GPU specifications", url: "https://www.amd.com/en/products/specifications/graphics.html" };

const NO_LINK: GpuSpecs["multiGpu"] = { interconnect: null, maxLinked: null, bandwidthGBs: null, note: null };
const FHFL_PASSIVE = { slotWidth: 2, lengthMm: 267.7, heightMm: 111.15, fullHeight: true, lowProfileBracket: false, cooling: "passive" as const };

const gpu = (g: Gpu) => g;

export const GPUS = products("gpu", [
  gpu({
    slug: "nvidia-h100-pcie-80gb", subtype: "NVIDIA Data Center", manufacturer: "nvidia", model: "H100 PCIe 80GB", series: "Hopper", releaseDate: "2022-09",
    specStatus: "COMPILED", sources: [NV_DC], sample: { priceUsd: 25000, availability: "LIMITED" },
    specs: {
      line: "NVIDIA Data Center", architecture: "Hopper", formFactor: "PCIe", memoryGB: 80, memoryType: "HBM2e", memoryBusBits: 5120, memoryBandwidthGBs: 2000, eccMemory: true,
      boardPowerW: 350, boardPowerMaxW: null, pcieGen: 5, pcieLanes: 16, ...FHFL_PASSIVE,
      powerConnectors: [{ type: "12V-2x6", count: 1 }], powerConnectorLocation: "rear",
      multiGpu: { interconnect: "NVLink bridge", maxLinked: 2, bandwidthGBs: 600, note: "Pairs of cards via 3 NVLink bridges." },
      compute: { fp64Tflops: 26, fp32Tflops: 51, fp16TensorTflops: 756, fp8TensorTflops: 1513, peakAi: { value: 3026, unit: "TFLOPS", precision: "FP8", sparse: true }, note: null },
      displayOutputs: 0, virtualization: "NVIDIA vGPU; MIG up to 7 instances",
    },
  }),
  gpu({
    slug: "nvidia-h100-nvl", subtype: "NVIDIA Data Center", manufacturer: "nvidia", model: "H100 NVL 94GB", series: "Hopper", releaseDate: "2023-03",
    specStatus: "COMPILED", sources: [NV_DC], sample: { priceUsd: 28000, availability: "LIMITED" },
    notes: "Configurable board power 350–400 W; modelled at 400 W.",
    specs: {
      line: "NVIDIA Data Center", architecture: "Hopper", formFactor: "PCIe", memoryGB: 94, memoryType: "HBM3", memoryBusBits: null, memoryBandwidthGBs: 3900, eccMemory: true,
      boardPowerW: 400, boardPowerMaxW: 400, pcieGen: 5, pcieLanes: 16, ...FHFL_PASSIVE,
      powerConnectors: [{ type: "12V-2x6", count: 1 }], powerConnectorLocation: "rear",
      multiGpu: { interconnect: "NVLink bridge", maxLinked: 2, bandwidthGBs: 600, note: null },
      compute: { fp64Tflops: 30, fp32Tflops: 60, fp16TensorTflops: 835, fp8TensorTflops: 1670, peakAi: { value: 3341, unit: "TFLOPS", precision: "FP8", sparse: true }, note: null },
      displayOutputs: 0, virtualization: "NVIDIA vGPU; MIG up to 7 instances",
    },
  }),
  gpu({
    slug: "nvidia-h200-nvl", subtype: "NVIDIA Data Center", manufacturer: "nvidia", model: "H200 NVL 141GB", series: "Hopper", releaseDate: "2024-11",
    specStatus: "COMPILED", sources: [NV_DC], sample: { priceUsd: 31000, availability: "LIMITED" },
    notes: "Board power configurable up to 600 W; modelled at 600 W.",
    specs: {
      line: "NVIDIA Data Center", architecture: "Hopper", formFactor: "PCIe", memoryGB: 141, memoryType: "HBM3e", memoryBusBits: null, memoryBandwidthGBs: 4800, eccMemory: true,
      boardPowerW: 600, boardPowerMaxW: 600, pcieGen: 5, pcieLanes: 16, ...FHFL_PASSIVE,
      powerConnectors: [{ type: "12V-2x6", count: 1 }], powerConnectorLocation: "rear",
      multiGpu: { interconnect: "NVLink bridge", maxLinked: 4, bandwidthGBs: 900, note: "2-way or 4-way NVLink bridges." },
      compute: { fp64Tflops: 30, fp32Tflops: 60, fp16TensorTflops: 835, fp8TensorTflops: 1670, peakAi: { value: 3341, unit: "TFLOPS", precision: "FP8", sparse: true }, note: null },
      displayOutputs: 0, virtualization: "MIG up to 7 instances",
    },
  }),
  gpu({
    slug: "nvidia-l40s", subtype: "NVIDIA Data Center", manufacturer: "nvidia", model: "L40S 48GB", series: "Ada Lovelace", releaseDate: "2023-08",
    specStatus: "COMPILED", sources: [NV_DC], sample: { priceUsd: 8500, availability: "IN_STOCK" },
    specs: {
      line: "NVIDIA Data Center", architecture: "Ada Lovelace", formFactor: "PCIe", memoryGB: 48, memoryType: "GDDR6", memoryBusBits: 384, memoryBandwidthGBs: 864, eccMemory: true,
      boardPowerW: 350, boardPowerMaxW: null, pcieGen: 4, pcieLanes: 16, ...FHFL_PASSIVE,
      powerConnectors: [{ type: "12V-2x6", count: 1 }], powerConnectorLocation: "rear",
      multiGpu: NO_LINK,
      compute: { fp64Tflops: null, fp32Tflops: 91.6, fp16TensorTflops: 362, fp8TensorTflops: 733, peakAi: { value: 1466, unit: "TFLOPS", precision: "FP8", sparse: true }, note: null },
      displayOutputs: 4, virtualization: "NVIDIA vGPU",
    },
  }),
  gpu({
    slug: "nvidia-l4", subtype: "NVIDIA Data Center", manufacturer: "nvidia", model: "L4 24GB", series: "Ada Lovelace", releaseDate: "2023-03",
    specStatus: "COMPILED", sources: [NV_DC], sample: { priceUsd: 2600, availability: "IN_STOCK" },
    notes: "Single-slot, low-profile, slot-powered (no auxiliary power connector).",
    specs: {
      line: "NVIDIA Data Center", architecture: "Ada Lovelace", formFactor: "PCIe", memoryGB: 24, memoryType: "GDDR6", memoryBusBits: 192, memoryBandwidthGBs: 300, eccMemory: true,
      boardPowerW: 72, boardPowerMaxW: null, pcieGen: 4, pcieLanes: 16, slotWidth: 1, lengthMm: 168, heightMm: 68.6, fullHeight: false, lowProfileBracket: true, cooling: "passive",
      powerConnectors: [], powerConnectorLocation: "none",
      multiGpu: NO_LINK,
      compute: { fp64Tflops: null, fp32Tflops: 30.3, fp16TensorTflops: 121, fp8TensorTflops: 242.5, peakAi: { value: 485, unit: "TFLOPS", precision: "FP8", sparse: true }, note: null },
      displayOutputs: 0, virtualization: "NVIDIA vGPU",
    },
  }),
  gpu({
    slug: "nvidia-a100-80gb-pcie", subtype: "NVIDIA Data Center", manufacturer: "nvidia", model: "A100 80GB PCIe", series: "Ampere", releaseDate: "2021-06",
    specStatus: "COMPILED", sources: [NV_DC], sample: { priceUsd: 15000, availability: "LIMITED" },
    notes: "Uses an 8-pin CPU (EPS-12V) power connector, not a PCIe 8-pin.",
    specs: {
      line: "NVIDIA Data Center", architecture: "Ampere", formFactor: "PCIe", memoryGB: 80, memoryType: "HBM2e", memoryBusBits: 5120, memoryBandwidthGBs: 1935, eccMemory: true,
      boardPowerW: 300, boardPowerMaxW: null, pcieGen: 4, pcieLanes: 16, ...FHFL_PASSIVE,
      powerConnectors: [{ type: "EPS 8-pin", count: 1 }], powerConnectorLocation: "rear",
      multiGpu: { interconnect: "NVLink bridge", maxLinked: 2, bandwidthGBs: 600, note: null },
      compute: { fp64Tflops: 9.7, fp32Tflops: 19.5, fp16TensorTflops: 312, fp8TensorTflops: null, peakAi: { value: 624, unit: "TFLOPS", precision: "FP16", sparse: true }, note: "No FP8 support on Ampere." },
      displayOutputs: 0, virtualization: "NVIDIA vGPU; MIG up to 7 instances",
    },
  }),
  gpu({
    slug: "nvidia-h100-sxm5-80gb", subtype: "NVIDIA Data Center", manufacturer: "nvidia", model: "H100 SXM5 80GB", series: "Hopper", releaseDate: "2022-09",
    specStatus: "COMPILED", sources: [NV_DC], sample: null,
    notes: "SXM5 module, sold only as part of HGX H100 baseboards in complete systems. Included to show why SXM modules cannot be used in PCIe builds.",
    specs: {
      line: "NVIDIA Data Center", architecture: "Hopper", formFactor: "SXM5", memoryGB: 80, memoryType: "HBM3", memoryBusBits: 5120, memoryBandwidthGBs: 3350, eccMemory: true,
      boardPowerW: 700, boardPowerMaxW: null, pcieGen: 5, pcieLanes: 16, slotWidth: 0.01, lengthMm: null, heightMm: null, fullHeight: false, lowProfileBracket: false, cooling: "passive",
      powerConnectors: null, powerConnectorLocation: null,
      multiGpu: { interconnect: "NVLink 4 (via NVSwitch on HGX)", maxLinked: 8, bandwidthGBs: 900, note: null },
      compute: { fp64Tflops: 34, fp32Tflops: 67, fp16TensorTflops: 989, fp8TensorTflops: 1979, peakAi: { value: 3958, unit: "TFLOPS", precision: "FP8", sparse: true }, note: null },
      displayOutputs: 0, virtualization: "MIG up to 7 instances",
    },
  }),
  gpu({
    slug: "nvidia-rtx-6000-ada", subtype: "NVIDIA RTX Professional", manufacturer: "nvidia", model: "RTX 6000 Ada Generation", series: "Ada Lovelace", releaseDate: "2022-12",
    msrpUsd: 6800, msrpNote: "NVIDIA list price at launch", specStatus: "COMPILED", sources: [NV_PRO], sample: { priceUsd: 6900, availability: "IN_STOCK" },
    specs: {
      line: "NVIDIA RTX Professional", architecture: "Ada Lovelace", formFactor: "PCIe", memoryGB: 48, memoryType: "GDDR6", memoryBusBits: 384, memoryBandwidthGBs: 960, eccMemory: true,
      boardPowerW: 300, boardPowerMaxW: null, pcieGen: 4, pcieLanes: 16, slotWidth: 2, lengthMm: 267, heightMm: 111, fullHeight: true, lowProfileBracket: false, cooling: "blower",
      powerConnectors: [{ type: "12V-2x6", count: 1 }], powerConnectorLocation: "rear",
      multiGpu: NO_LINK,
      compute: { fp64Tflops: null, fp32Tflops: 91.1, fp16TensorTflops: null, fp8TensorTflops: null, peakAi: { value: 1457, unit: "TFLOPS", precision: "FP8", sparse: true }, note: "NVIDIA publishes the sparse FP8 tensor figure." },
      displayOutputs: 4, virtualization: "NVIDIA vGPU",
    },
  }),
  gpu({
    slug: "nvidia-rtx-pro-6000-blackwell-workstation", subtype: "NVIDIA RTX PRO", manufacturer: "nvidia", model: "RTX PRO 6000 Blackwell Workstation Edition", series: "Blackwell", releaseDate: "2025-04",
    specStatus: "INCOMPLETE", sources: [NV_PRO], sample: { priceUsd: 8600, availability: "IN_STOCK" },
    notes: "600 W double flow-through cooler. Not designed for dense multi-GPU servers; NVIDIA offers Max-Q (300 W blower) and Server Edition (passive) variants for that.",
    specs: {
      line: "NVIDIA RTX PRO", architecture: "Blackwell", formFactor: "PCIe", memoryGB: 96, memoryType: "GDDR7", memoryBusBits: 512, memoryBandwidthGBs: 1792, eccMemory: true,
      boardPowerW: 600, boardPowerMaxW: null, pcieGen: 5, pcieLanes: 16, slotWidth: 2, lengthMm: 304, heightMm: 137, fullHeight: true, lowProfileBracket: false, cooling: "flow-through",
      powerConnectors: [{ type: "12V-2x6", count: 1 }], powerConnectorLocation: "top",
      multiGpu: NO_LINK,
      compute: { fp64Tflops: null, fp32Tflops: null, fp16TensorTflops: null, fp8TensorTflops: null, peakAi: { value: 4000, unit: "TOPS", precision: "FP4", sparse: true }, note: "NVIDIA publishes a headline FP4 (sparse) AI TOPS figure." },
      displayOutputs: 4, virtualization: null,
    },
  }),
  gpu({
    slug: "nvidia-rtx-a6000", subtype: "NVIDIA RTX Professional", manufacturer: "nvidia", model: "RTX A6000", series: "Ampere", releaseDate: "2020-12",
    msrpUsd: 4650, msrpNote: "NVIDIA list price at launch", specStatus: "COMPILED", sources: [NV_PRO], sample: { priceUsd: 4600, availability: "IN_STOCK" },
    notes: "Uses an 8-pin CPU (EPS-12V) power connector.",
    specs: {
      line: "NVIDIA RTX Professional", architecture: "Ampere", formFactor: "PCIe", memoryGB: 48, memoryType: "GDDR6", memoryBusBits: 384, memoryBandwidthGBs: 768, eccMemory: true,
      boardPowerW: 300, boardPowerMaxW: null, pcieGen: 4, pcieLanes: 16, slotWidth: 2, lengthMm: 267, heightMm: 111, fullHeight: true, lowProfileBracket: false, cooling: "blower",
      powerConnectors: [{ type: "EPS 8-pin", count: 1 }], powerConnectorLocation: "rear",
      multiGpu: { interconnect: "NVLink bridge", maxLinked: 2, bandwidthGBs: 112.5, note: null },
      compute: { fp64Tflops: null, fp32Tflops: 38.7, fp16TensorTflops: null, fp8TensorTflops: null, peakAi: { value: 309.7, unit: "TFLOPS", precision: "Tensor (sparse)", sparse: true }, note: null },
      displayOutputs: 4, virtualization: "NVIDIA vGPU",
    },
  }),
  gpu({
    slug: "nvidia-rtx-4000-ada", subtype: "NVIDIA RTX Professional", manufacturer: "nvidia", model: "RTX 4000 Ada Generation", series: "Ada Lovelace", releaseDate: "2023-08",
    msrpUsd: 1250, msrpNote: "NVIDIA list price at launch", specStatus: "COMPILED", sources: [NV_PRO], sample: { priceUsd: 1250, availability: "IN_STOCK" },
    specs: {
      line: "NVIDIA RTX Professional", architecture: "Ada Lovelace", formFactor: "PCIe", memoryGB: 20, memoryType: "GDDR6", memoryBusBits: 160, memoryBandwidthGBs: 360, eccMemory: true,
      boardPowerW: 130, boardPowerMaxW: null, pcieGen: 4, pcieLanes: 16, slotWidth: 1, lengthMm: 241, heightMm: 111, fullHeight: true, lowProfileBracket: false, cooling: "blower",
      powerConnectors: [{ type: "12V-2x6", count: 1 }], powerConnectorLocation: "rear",
      multiGpu: NO_LINK,
      compute: { fp64Tflops: null, fp32Tflops: 26.7, fp16TensorTflops: null, fp8TensorTflops: null, peakAi: { value: 327.6, unit: "TFLOPS", precision: "FP8", sparse: true }, note: null },
      displayOutputs: 4, virtualization: null,
    },
  }),
  gpu({
    slug: "nvidia-geforce-rtx-5090-fe", subtype: "NVIDIA GeForce", manufacturer: "nvidia", model: "GeForce RTX 5090 Founders Edition", series: "Blackwell", releaseDate: "2025-01-30",
    msrpUsd: 1999, msrpNote: "NVIDIA MSRP at launch", specStatus: "COMPILED", sources: [NV_GF], sample: { priceUsd: 2500, availability: "LIMITED" },
    notes: "Partner cards are typically 2.5–3.5 slots and longer than the Founders Edition.",
    specs: {
      line: "NVIDIA GeForce", architecture: "Blackwell", formFactor: "PCIe", memoryGB: 32, memoryType: "GDDR7", memoryBusBits: 512, memoryBandwidthGBs: 1792, eccMemory: false,
      boardPowerW: 575, boardPowerMaxW: null, pcieGen: 5, pcieLanes: 16, slotWidth: 2, lengthMm: 304, heightMm: 137, fullHeight: true, lowProfileBracket: false, cooling: "flow-through",
      powerConnectors: [{ type: "12V-2x6", count: 1 }], powerConnectorLocation: "top",
      multiGpu: NO_LINK,
      compute: { fp64Tflops: null, fp32Tflops: 104.8, fp16TensorTflops: null, fp8TensorTflops: null, peakAi: { value: 3352, unit: "TOPS", precision: "FP4", sparse: true }, note: null },
      displayOutputs: 4, virtualization: null,
    },
  }),
  gpu({
    slug: "nvidia-geforce-rtx-4090-fe", subtype: "NVIDIA GeForce", manufacturer: "nvidia", model: "GeForce RTX 4090 Founders Edition", series: "Ada Lovelace", releaseDate: "2022-10-12",
    msrpUsd: 1599, msrpNote: "NVIDIA MSRP at launch", specStatus: "COMPILED", sources: [NV_GF], sample: { priceUsd: 1900, availability: "LIMITED" },
    specs: {
      line: "NVIDIA GeForce", architecture: "Ada Lovelace", formFactor: "PCIe", memoryGB: 24, memoryType: "GDDR6X", memoryBusBits: 384, memoryBandwidthGBs: 1008, eccMemory: false,
      boardPowerW: 450, boardPowerMaxW: null, pcieGen: 4, pcieLanes: 16, slotWidth: 3, lengthMm: 304, heightMm: 137, fullHeight: true, lowProfileBracket: false, cooling: "flow-through",
      powerConnectors: [{ type: "12V-2x6", count: 1 }], powerConnectorLocation: "top",
      multiGpu: NO_LINK,
      compute: { fp64Tflops: null, fp32Tflops: 82.6, fp16TensorTflops: null, fp8TensorTflops: null, peakAi: { value: 1321, unit: "TOPS", precision: "FP8", sparse: true }, note: null },
      displayOutputs: 4, virtualization: null,
    },
  }),
  gpu({
    slug: "amd-radeon-rx-7900-xtx", subtype: "AMD Radeon", manufacturer: "amd", model: "Radeon RX 7900 XTX (reference)", series: "RDNA 3", releaseDate: "2022-12-13",
    msrpUsd: 999, msrpNote: "AMD MSRP at launch", specStatus: "COMPILED", sources: [AMD_GPU], sample: { priceUsd: 900, availability: "IN_STOCK" },
    specs: {
      line: "AMD Radeon", architecture: "RDNA 3", formFactor: "PCIe", memoryGB: 24, memoryType: "GDDR6", memoryBusBits: 384, memoryBandwidthGBs: 960, eccMemory: false,
      boardPowerW: 355, boardPowerMaxW: null, pcieGen: 4, pcieLanes: 16, slotWidth: 2.5, lengthMm: 287, heightMm: 123, fullHeight: true, lowProfileBracket: false, cooling: "axial",
      powerConnectors: [{ type: "PCIe 8-pin", count: 2 }], powerConnectorLocation: "top",
      multiGpu: NO_LINK,
      compute: { fp64Tflops: null, fp32Tflops: 61.4, fp16TensorTflops: null, fp8TensorTflops: null, peakAi: null, note: null },
      displayOutputs: 4, virtualization: null,
    },
  }),
  gpu({
    slug: "amd-radeon-pro-w7900-dual-slot", subtype: "AMD Radeon PRO", manufacturer: "amd", model: "Radeon PRO W7900 Dual Slot", series: "RDNA 3", releaseDate: null,
    specStatus: "INCOMPLETE", sources: [AMD_GPU], sample: { priceUsd: 3500, availability: "IN_STOCK" },
    notes: "Card length and power connector complement are not recorded in our data.",
    specs: {
      line: "AMD Radeon PRO", architecture: "RDNA 3", formFactor: "PCIe", memoryGB: 48, memoryType: "GDDR6", memoryBusBits: 384, memoryBandwidthGBs: 864, eccMemory: true,
      boardPowerW: 295, boardPowerMaxW: null, pcieGen: 4, pcieLanes: 16, slotWidth: 2, lengthMm: null, heightMm: null, fullHeight: true, lowProfileBracket: false, cooling: "blower",
      powerConnectors: null, powerConnectorLocation: null,
      multiGpu: NO_LINK,
      compute: { fp64Tflops: null, fp32Tflops: 61.3, fp16TensorTflops: null, fp8TensorTflops: null, peakAi: null, note: null },
      displayOutputs: 4, virtualization: null,
    },
  }),
  gpu({
    slug: "amd-instinct-mi210", subtype: "AMD Instinct", manufacturer: "amd", model: "Instinct MI210 64GB", series: "CDNA 2", releaseDate: "2022-03",
    specStatus: "INCOMPLETE", sources: [AMD_GPU], sample: { priceUsd: 9000, availability: "LIMITED" },
    notes: "Power connector complement is not recorded in our data.",
    specs: {
      line: "AMD Instinct", architecture: "CDNA 2", formFactor: "PCIe", memoryGB: 64, memoryType: "HBM2e", memoryBusBits: 4096, memoryBandwidthGBs: 1638, eccMemory: true,
      boardPowerW: 300, boardPowerMaxW: null, pcieGen: 4, pcieLanes: 16, ...FHFL_PASSIVE, lengthMm: 267,
      powerConnectors: null, powerConnectorLocation: "rear",
      multiGpu: { interconnect: "Infinity Fabric Link bridge", maxLinked: 4, bandwidthGBs: null, note: "2- or 4-GPU bridge configurations." },
      compute: { fp64Tflops: 22.6, fp32Tflops: 22.6, fp16TensorTflops: 181, fp8TensorTflops: null, peakAi: null, note: "Matrix FP64 45.3 TFLOPS." },
      displayOutputs: 0, virtualization: null,
    },
  }),
  gpu({
    slug: "amd-instinct-mi300x", subtype: "AMD Instinct", manufacturer: "amd", model: "Instinct MI300X 192GB (OAM)", series: "CDNA 3", releaseDate: "2023-12-06",
    specStatus: "COMPILED", sources: [AMD_GPU], sample: null,
    notes: "OAM module for 8-GPU UBB platforms; not a PCIe card.",
    specs: {
      line: "AMD Instinct", architecture: "CDNA 3", formFactor: "OAM", memoryGB: 192, memoryType: "HBM3", memoryBusBits: 8192, memoryBandwidthGBs: 5300, eccMemory: true,
      boardPowerW: 750, boardPowerMaxW: null, pcieGen: 5, pcieLanes: 16, slotWidth: 0.01, lengthMm: null, heightMm: null, fullHeight: false, lowProfileBracket: false, cooling: "passive",
      powerConnectors: null, powerConnectorLocation: null,
      multiGpu: { interconnect: "Infinity Fabric (OAM, 8-GPU UBB)", maxLinked: 8, bandwidthGBs: 896, note: null },
      compute: { fp64Tflops: 81.7, fp32Tflops: 163.4, fp16TensorTflops: 1307, fp8TensorTflops: 2615, peakAi: { value: 5230, unit: "TFLOPS", precision: "FP8", sparse: true }, note: null },
      displayOutputs: 0, virtualization: null,
    },
  }),
  gpu({
    slug: "intel-data-center-gpu-max-1100", subtype: "Intel Data Center GPU", manufacturer: "intel", model: "Data Center GPU Max 1100", series: "Xe-HPC (Ponte Vecchio)", releaseDate: "2023-01",
    specStatus: "INCOMPLETE", sources: [{ label: "Intel (Data Center GPU Max Series)", url: "https://www.intel.com" }],
    sample: { priceUsd: 7000, availability: "LIMITED" },
    notes: "Card length and power connector complement are not recorded in our data.",
    specs: {
      line: "Intel Data Center GPU", architecture: "Xe-HPC", formFactor: "PCIe", memoryGB: 48, memoryType: "HBM2e", memoryBusBits: null, memoryBandwidthGBs: 1229, eccMemory: true,
      boardPowerW: 300, boardPowerMaxW: null, pcieGen: 5, pcieLanes: 16, slotWidth: 2, lengthMm: null, heightMm: null, fullHeight: true, lowProfileBracket: false, cooling: "passive",
      powerConnectors: null, powerConnectorLocation: null,
      multiGpu: { interconnect: "Xe Link bridge", maxLinked: 4, bandwidthGBs: null, note: null },
      compute: { fp64Tflops: 22.2, fp32Tflops: 22.2, fp16TensorTflops: 352, fp8TensorTflops: null, peakAi: null, note: null },
      displayOutputs: 0, virtualization: "SR-IOV",
    },
  }),
]);
