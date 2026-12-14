import type { CpuSpecs } from "../../src/lib/domain/specs";
import { products, type SeedInput, type Source } from "./types";

const AMD_SPECS: Source = { label: "AMD processor specifications", url: "https://www.amd.com/en/products/specifications/processors.html" };
const INTEL_ARK: Source = { label: "Intel ARK product specifications", url: "https://ark.intel.com" };

const ZEN4_ISA = ["x86-64-v4", "AVX-512 (F/CD/BW/DQ/VL)", "AVX-512 VNNI", "AVX-512 BF16", "AVX2 / FMA3", "AES-NI / VAES", "SHA", "AMD SEV-SNP"];
const ZEN5_ISA = ["x86-64-v4", "AVX-512 (full 512-bit datapath)", "AVX-512 VNNI", "AVX-512 BF16", "AVX-VNNI", "AVX2 / FMA3", "AES-NI / VAES", "SHA", "AMD SEV-SNP"];
const ZEN3_ISA = ["x86-64-v3", "AVX2 / FMA3", "AES-NI", "SHA", "AMD SEV-SNP"];
const SPR_ISA = ["x86-64-v4", "AVX-512", "AVX-512 VNNI", "AVX-512 BF16", "AMX (BF16/INT8)", "AVX-VNNI", "AES-NI", "Intel SGX"];
const EMR_ISA = [...SPR_ISA, "Intel TDX"];
const GNR_ISA = ["x86-64-v4", "AVX-512", "AMX (BF16/INT8/FP16)", "AVX-VNNI", "AES-NI", "Intel TDX", "Intel SGX"];
const SRF_ISA = ["x86-64-v3", "AVX2 / FMA3", "AVX-VNNI", "AVX-IFMA", "AES-NI"];
const RPL_ISA = ["x86-64-v3", "AVX2 / FMA3", "AVX-VNNI", "AES-NI", "SHA"];

type Cpu = SeedInput<"cpu">;

interface EpycArgs {
  model: string;
  cores: number;
  base: number;
  boost: number;
  l3: number;
  tdp: number;
  ctdp?: [number, number];
  p?: boolean;
  msrp: number | null;
  release: string;
  slug: string;
  line?: CpuSpecs["line"];
  codename?: string;
  arch?: string;
  threads?: number;
  sample?: number;
  notes?: string;
}

function epyc9004(a: EpycArgs): Cpu {
  return {
    slug: a.slug,
    subtype: a.line ?? "AMD EPYC",
    manufacturer: "amd",
    model: a.model,
    series: a.line === "AMD EPYC Embedded" ? "EPYC Embedded 9004" : "EPYC 9004",
    releaseDate: a.release,
    msrpUsd: a.msrp,
    msrpNote: a.msrp ? "AMD 1ku list price at launch" : null,
    specStatus: "COMPILED",
    sources: [AMD_SPECS],
    notes: a.notes ?? null,
    specs: {
      line: a.line ?? "AMD EPYC",
      family: "epyc-9004",
      socket: "SP5",
      codename: a.codename ?? "Genoa",
      architecture: a.arch ?? "Zen 4",
      cores: a.cores,
      threads: a.threads ?? a.cores * 2,
      coreConfig: null,
      baseClockGhz: a.base,
      boostClockGhz: a.boost,
      l3CacheMb: a.l3,
      tdpW: a.tdp,
      cTdpW: a.ctdp ? { min: a.ctdp[0], max: a.ctdp[1] } : null,
      maxSockets: a.p ? 1 : 2,
      interSocketLink: a.p ? null : "AMD Infinity Fabric (xGMI)",
      memory: { generation: "DDR5", channels: 12, types: ["RDIMM", "3DS-RDIMM"], maxSpeedMT: 4800, mrdimmSpeedMT: null, maxCapacityGB: 6144, ecc: "supported" },
      pcie: { gen: 5, lanes: 128, secondaryGen: null, secondaryLanes: null, lanes2P: a.p ? null : 160, note: "128 PCIe 5.0 lanes per socket; up to 160 usable in 2P platforms" },
      integratedGraphics: { present: false, name: null },
      instructionSets: ZEN4_ISA,
    },
    sample: { priceUsd: a.sample ?? Math.round((a.msrp ?? 0) * 0.97), availability: "IN_STOCK" },
  };
}

function epyc9005(a: EpycArgs): Cpu {
  return {
    slug: a.slug,
    subtype: "AMD EPYC",
    manufacturer: "amd",
    model: a.model,
    series: "EPYC 9005",
    releaseDate: a.release,
    msrpUsd: a.msrp,
    msrpNote: a.msrp ? "AMD 1ku list price at launch" : null,
    specStatus: "COMPILED",
    sources: [AMD_SPECS],
    notes: [a.notes, "Memory: DDR5-6000 is the standard rating; AMD lists up to DDR5-6400 on qualified platforms and modules."].filter(Boolean).join(" "),
    specs: {
      line: "AMD EPYC",
      family: "epyc-9005",
      socket: "SP5",
      codename: a.codename ?? "Turin",
      architecture: a.arch ?? "Zen 5",
      cores: a.cores,
      threads: a.cores * 2,
      coreConfig: null,
      baseClockGhz: a.base,
      boostClockGhz: a.boost,
      l3CacheMb: a.l3,
      tdpW: a.tdp,
      cTdpW: null,
      maxSockets: a.p ? 1 : 2,
      interSocketLink: a.p ? null : "AMD Infinity Fabric (xGMI)",
      memory: { generation: "DDR5", channels: 12, types: ["RDIMM", "3DS-RDIMM"], maxSpeedMT: 6000, mrdimmSpeedMT: null, maxCapacityGB: 6144, ecc: "supported" },
      pcie: { gen: 5, lanes: 128, secondaryGen: null, secondaryLanes: null, lanes2P: a.p ? null : 160, note: "128 PCIe 5.0 lanes per socket; up to 160 usable in 2P platforms" },
      integratedGraphics: { present: false, name: null },
      instructionSets: ZEN5_ISA,
    },
    sample: { priceUsd: a.sample ?? Math.round((a.msrp ?? 0) * 0.97), availability: "IN_STOCK" },
  };
}

function epyc7003(a: EpycArgs): Cpu {
  return {
    slug: a.slug,
    subtype: "AMD EPYC",
    manufacturer: "amd",
    model: a.model,
    series: "EPYC 7003",
    releaseDate: a.release,
    msrpUsd: a.msrp,
    msrpNote: a.msrp ? "AMD 1ku list price at launch" : null,
    specStatus: "COMPILED",
    sources: [AMD_SPECS],
    notes: a.notes ?? null,
    specs: {
      line: "AMD EPYC",
      family: "epyc-7003",
      socket: "SP3",
      codename: "Milan",
      architecture: "Zen 3",
      cores: a.cores,
      threads: a.cores * 2,
      coreConfig: null,
      baseClockGhz: a.base,
      boostClockGhz: a.boost,
      l3CacheMb: a.l3,
      tdpW: a.tdp,
      cTdpW: a.ctdp ? { min: a.ctdp[0], max: a.ctdp[1] } : null,
      maxSockets: a.p ? 1 : 2,
      interSocketLink: a.p ? null : "AMD Infinity Fabric (xGMI)",
      memory: { generation: "DDR4", channels: 8, types: ["RDIMM", "LRDIMM", "3DS-RDIMM", "3DS-LRDIMM"], maxSpeedMT: 3200, mrdimmSpeedMT: null, maxCapacityGB: 4096, ecc: "supported" },
      pcie: { gen: 4, lanes: 128, secondaryGen: null, secondaryLanes: null, lanes2P: a.p ? null : 160, note: "128 PCIe 4.0 lanes per socket" },
      integratedGraphics: { present: false, name: null },
      instructionSets: ZEN3_ISA,
    },
    sample: { priceUsd: a.sample ?? Math.round((a.msrp ?? 0) * 0.6), availability: "LIMITED" },
  };
}

function epyc4004(a: EpycArgs): Cpu {
  return {
    slug: a.slug,
    subtype: "AMD EPYC",
    manufacturer: "amd",
    model: a.model,
    series: "EPYC 4004",
    releaseDate: a.release,
    msrpUsd: a.msrp,
    msrpNote: a.msrp ? "AMD 1ku list price at launch" : null,
    specStatus: "COMPILED",
    sources: [AMD_SPECS],
    notes: a.notes ?? null,
    specs: {
      line: "AMD EPYC",
      family: "epyc-4004",
      socket: "AM5",
      codename: "Raphael",
      architecture: "Zen 4",
      cores: a.cores,
      threads: a.cores * 2,
      coreConfig: null,
      baseClockGhz: a.base,
      boostClockGhz: a.boost,
      l3CacheMb: a.l3,
      tdpW: a.tdp,
      cTdpW: null,
      maxSockets: 1,
      interSocketLink: null,
      memory: { generation: "DDR5", channels: 2, types: ["UDIMM"], maxSpeedMT: 5200, mrdimmSpeedMT: null, maxCapacityGB: 192, ecc: "supported" },
      pcie: { gen: 5, lanes: 24, secondaryGen: null, secondaryLanes: null, lanes2P: null, note: "28 PCIe 5.0 lanes total; 4 link to the chipset" },
      integratedGraphics: { present: true, name: "AMD Radeon Graphics (2 CU)" },
      instructionSets: ZEN4_ISA,
    },
    sample: { priceUsd: a.sample ?? Math.round((a.msrp ?? 0) * 0.95), availability: "IN_STOCK" },
  };
}

function threadripper(a: EpycArgs & { pro: boolean }): Cpu {
  return {
    slug: a.slug,
    subtype: a.pro ? "AMD Ryzen Threadripper PRO" : "AMD Ryzen Threadripper",
    manufacturer: "amd",
    model: a.model,
    series: a.pro ? "Ryzen Threadripper PRO 7000 WX" : "Ryzen Threadripper 7000",
    releaseDate: a.release,
    msrpUsd: a.msrp,
    msrpNote: a.msrp ? "AMD suggested price at launch" : null,
    specStatus: "COMPILED",
    sources: [AMD_SPECS],
    notes: null,
    specs: {
      line: a.pro ? "AMD Ryzen Threadripper PRO" : "AMD Ryzen Threadripper",
      family: a.pro ? "tr-pro-7000wx" : "tr-7000",
      socket: "sTR5",
      codename: "Storm Peak",
      architecture: "Zen 4",
      cores: a.cores,
      threads: a.cores * 2,
      coreConfig: null,
      baseClockGhz: a.base,
      boostClockGhz: a.boost,
      l3CacheMb: a.l3,
      tdpW: a.tdp,
      cTdpW: null,
      maxSockets: 1,
      interSocketLink: null,
      memory: a.pro
        ? { generation: "DDR5", channels: 8, types: ["RDIMM"], maxSpeedMT: 5200, mrdimmSpeedMT: null, maxCapacityGB: 2048, ecc: "supported" }
        : { generation: "DDR5", channels: 4, types: ["RDIMM"], maxSpeedMT: 5200, mrdimmSpeedMT: null, maxCapacityGB: 1024, ecc: "supported" },
      pcie: a.pro
        ? { gen: 5, lanes: 128, secondaryGen: null, secondaryLanes: null, lanes2P: null, note: "128 PCIe 5.0 lanes on WRX90" }
        : { gen: 5, lanes: 48, secondaryGen: 4, secondaryLanes: 32, lanes2P: null, note: "48 PCIe 5.0 + 32 PCIe 4.0 CPU lanes on TRX50, plus chipset lanes" },
      integratedGraphics: { present: false, name: null },
      instructionSets: ZEN4_ISA,
    },
    sample: { priceUsd: a.sample ?? Math.round((a.msrp ?? 0) * 0.95), availability: "IN_STOCK" },
  };
}

interface XeonArgs {
  slug: string;
  model: string;
  family: CpuSpecs["family"];
  line: CpuSpecs["line"];
  series: string;
  codename: string;
  arch: string;
  socket: CpuSpecs["socket"];
  cores: number;
  threads: number;
  base: number;
  boost: number;
  l3: number;
  tdp: number;
  maxSockets: number;
  link: string | null;
  mem: CpuSpecs["memory"];
  pcie: CpuSpecs["pcie"];
  igpu?: CpuSpecs["integratedGraphics"];
  isa: string[];
  msrp: number | null;
  msrpNote?: string;
  release: string;
  coreConfig?: string | null;
  sources?: Source[];
  status?: "CROSS_CHECKED" | "COMPILED" | "INCOMPLETE";
  sample: number;
  notes?: string;
}

function intel(a: XeonArgs): Cpu {
  return {
    slug: a.slug,
    subtype: a.line,
    manufacturer: "intel",
    model: a.model,
    series: a.series,
    releaseDate: a.release,
    msrpUsd: a.msrp,
    msrpNote: a.msrp ? (a.msrpNote ?? "Intel recommended customer price (RCP) at launch") : null,
    specStatus: a.status ?? "COMPILED",
    sources: a.sources ?? [INTEL_ARK],
    notes: a.notes ?? null,
    specs: {
      line: a.line,
      family: a.family,
      socket: a.socket,
      codename: a.codename,
      architecture: a.arch,
      cores: a.cores,
      threads: a.threads,
      coreConfig: a.coreConfig ?? null,
      baseClockGhz: a.base,
      boostClockGhz: a.boost,
      l3CacheMb: a.l3,
      tdpW: a.tdp,
      cTdpW: null,
      maxSockets: a.maxSockets,
      interSocketLink: a.link,
      memory: a.mem,
      pcie: a.pcie,
      integratedGraphics: a.igpu ?? { present: false, name: null },
      instructionSets: a.isa,
    },
    sample: { priceUsd: a.sample, availability: "IN_STOCK" },
  };
}

const SPR_MEM = (mt: number): CpuSpecs["memory"] => ({ generation: "DDR5", channels: 8, types: ["RDIMM", "3DS-RDIMM"], maxSpeedMT: mt, mrdimmSpeedMT: null, maxCapacityGB: 4096, ecc: "supported" });
const SPR_PCIE: CpuSpecs["pcie"] = { gen: 5, lanes: 80, secondaryGen: null, secondaryLanes: null, lanes2P: 160, note: "80 PCIe 5.0 lanes per socket" };

export const CPUS = products("cpu", [
  // --- AMD EPYC 9004 (Genoa / Genoa-X) ---------------------------------
  epyc9004({ slug: "amd-epyc-9654", model: "EPYC 9654", cores: 96, base: 2.4, boost: 3.7, l3: 384, tdp: 360, ctdp: [320, 400], msrp: 11805, release: "2022-11-10" }),
  epyc9004({ slug: "amd-epyc-9654p", model: "EPYC 9654P", cores: 96, base: 2.4, boost: 3.7, l3: 384, tdp: 360, ctdp: [320, 400], p: true, msrp: 10625, release: "2022-11-10" }),
  epyc9004({ slug: "amd-epyc-9554", model: "EPYC 9554", cores: 64, base: 3.1, boost: 3.75, l3: 256, tdp: 360, ctdp: [320, 400], msrp: 9087, release: "2022-11-10" }),
  epyc9004({ slug: "amd-epyc-9454", model: "EPYC 9454", cores: 48, base: 2.75, boost: 3.8, l3: 256, tdp: 290, ctdp: [240, 300], msrp: 5225, release: "2022-11-10" }),
  epyc9004({ slug: "amd-epyc-9354", model: "EPYC 9354", cores: 32, base: 3.25, boost: 3.8, l3: 256, tdp: 280, ctdp: [240, 300], msrp: 3420, release: "2022-11-10" }),
  epyc9004({ slug: "amd-epyc-9354p", model: "EPYC 9354P", cores: 32, base: 3.25, boost: 3.8, l3: 256, tdp: 280, ctdp: [240, 300], p: true, msrp: 2730, release: "2022-11-10" }),
  epyc9004({ slug: "amd-epyc-9124", model: "EPYC 9124", cores: 16, base: 3.0, boost: 3.7, l3: 64, tdp: 200, ctdp: [200, 240], msrp: 1083, release: "2022-11-10" }),
  epyc9004({ slug: "amd-epyc-9474f", model: "EPYC 9474F", cores: 48, base: 3.6, boost: 4.1, l3: 256, tdp: 360, ctdp: [320, 400], msrp: 6780, release: "2022-11-10" }),
  epyc9004({ slug: "amd-epyc-9684x", model: "EPYC 9684X", codename: "Genoa-X", arch: "Zen 4 with 3D V-Cache", cores: 96, base: 2.55, boost: 3.7, l3: 1152, tdp: 400, ctdp: [320, 400], msrp: 14756, release: "2023-06-13" }),
  // --- AMD EPYC Embedded 9004 ------------------------------------------
  epyc9004({
    slug: "amd-epyc-embedded-9654",
    model: "EPYC Embedded 9654",
    line: "AMD EPYC Embedded",
    cores: 96, base: 2.4, boost: 3.7, l3: 384, tdp: 360, ctdp: [320, 400],
    msrp: null, sample: 11900, release: "2023-03-14",
    notes: "Embedded variant of the EPYC 9654 (OPN 100-000000921) with a 7-year availability commitment and embedded features such as NTB. Electrical and platform requirements match the standard part.",
  }),
  epyc9004({
    slug: "amd-epyc-embedded-9354p",
    model: "EPYC Embedded 9354P",
    line: "AMD EPYC Embedded",
    cores: 32, base: 3.25, boost: 3.8, l3: 256, tdp: 280, ctdp: [240, 300], p: true,
    msrp: null, sample: 2900, release: "2023-03-14",
    notes: "Single-socket embedded variant of the EPYC 9354P with extended availability.",
  }),
  // --- AMD EPYC 9005 (Turin) -------------------------------------------
  epyc9005({ slug: "amd-epyc-9965", model: "EPYC 9965", codename: "Turin Dense", arch: "Zen 5c", cores: 192, base: 2.25, boost: 3.7, l3: 384, tdp: 500, msrp: 14813, release: "2024-10-10" }),
  epyc9005({ slug: "amd-epyc-9755", model: "EPYC 9755", cores: 128, base: 2.7, boost: 4.1, l3: 512, tdp: 500, msrp: 12984, release: "2024-10-10" }),
  epyc9005({ slug: "amd-epyc-9655", model: "EPYC 9655", cores: 96, base: 2.6, boost: 4.5, l3: 384, tdp: 400, msrp: 11852, release: "2024-10-10" }),
  epyc9005({ slug: "amd-epyc-9575f", model: "EPYC 9575F", cores: 64, base: 3.3, boost: 5.0, l3: 256, tdp: 400, msrp: 11791, release: "2024-10-10", notes: "High-frequency SKU often paired with GPU host nodes." }),
  epyc9005({ slug: "amd-epyc-9555", model: "EPYC 9555", cores: 64, base: 3.2, boost: 4.4, l3: 256, tdp: 360, msrp: 9826, release: "2024-10-10" }),
  epyc9005({ slug: "amd-epyc-9455", model: "EPYC 9455", cores: 48, base: 3.15, boost: 4.4, l3: 256, tdp: 300, msrp: 5412, release: "2024-10-10" }),
  epyc9005({ slug: "amd-epyc-9355", model: "EPYC 9355", cores: 32, base: 3.55, boost: 4.4, l3: 256, tdp: 280, msrp: 3694, release: "2024-10-10" }),
  epyc9005({ slug: "amd-epyc-9355p", model: "EPYC 9355P", cores: 32, base: 3.55, boost: 4.4, l3: 256, tdp: 280, p: true, msrp: 2998, release: "2024-10-10" }),
  epyc9005({ slug: "amd-epyc-9135", model: "EPYC 9135", cores: 16, base: 3.65, boost: 4.3, l3: 64, tdp: 200, msrp: 1214, release: "2024-10-10" }),
  // --- AMD EPYC 7003 (Milan) -------------------------------------------
  epyc7003({ slug: "amd-epyc-7763", model: "EPYC 7763", cores: 64, base: 2.45, boost: 3.5, l3: 256, tdp: 280, ctdp: [225, 280], msrp: 7890, release: "2021-03-15" }),
  epyc7003({ slug: "amd-epyc-7543", model: "EPYC 7543", cores: 32, base: 2.8, boost: 3.7, l3: 256, tdp: 225, ctdp: [225, 240], msrp: 3761, release: "2021-03-15" }),
  epyc7003({ slug: "amd-epyc-7443p", model: "EPYC 7443P", cores: 24, base: 2.85, boost: 4.0, l3: 128, tdp: 200, ctdp: [165, 200], p: true, msrp: 1337, release: "2021-03-15" }),
  epyc7003({ slug: "amd-epyc-7313p", model: "EPYC 7313P", cores: 16, base: 3.0, boost: 3.7, l3: 128, tdp: 155, ctdp: [155, 180], p: true, msrp: 913, release: "2021-03-15" }),
  // --- AMD EPYC 4004 (AM5) ---------------------------------------------
  epyc4004({ slug: "amd-epyc-4564p", model: "EPYC 4564P", cores: 16, base: 4.5, boost: 5.7, l3: 64, tdp: 170, msrp: 699, release: "2024-05-21" }),
  epyc4004({ slug: "amd-epyc-4584px", model: "EPYC 4584PX", arch: "Zen 4 with 3D V-Cache", cores: 16, base: 4.2, boost: 5.7, l3: 128, tdp: 120, msrp: 699, release: "2024-05-21" }),
  epyc4004({ slug: "amd-epyc-4464p", model: "EPYC 4464P", cores: 12, base: 3.7, boost: 5.4, l3: 64, tdp: 65, msrp: 429, release: "2024-05-21" }),
  epyc4004({ slug: "amd-epyc-4344p", model: "EPYC 4344P", cores: 8, base: 3.8, boost: 5.3, l3: 32, tdp: 65, msrp: 329, release: "2024-05-21" }),
  epyc4004({ slug: "amd-epyc-4124p", model: "EPYC 4124P", cores: 4, base: 3.8, boost: 5.1, l3: 16, tdp: 65, msrp: 149, release: "2024-05-21" }),
  // --- Threadripper PRO 7000 WX / Threadripper 7000 ----------------------
  threadripper({ pro: true, slug: "amd-threadripper-pro-7995wx", model: "Ryzen Threadripper PRO 7995WX", cores: 96, base: 2.5, boost: 5.1, l3: 384, tdp: 350, msrp: 9999, release: "2023-11-21" }),
  threadripper({ pro: true, slug: "amd-threadripper-pro-7985wx", model: "Ryzen Threadripper PRO 7985WX", cores: 64, base: 3.2, boost: 5.1, l3: 256, tdp: 350, msrp: 7349, release: "2023-11-21" }),
  threadripper({ pro: true, slug: "amd-threadripper-pro-7975wx", model: "Ryzen Threadripper PRO 7975WX", cores: 32, base: 4.0, boost: 5.3, l3: 128, tdp: 350, msrp: 3899, release: "2023-11-21" }),
  threadripper({ pro: true, slug: "amd-threadripper-pro-7965wx", model: "Ryzen Threadripper PRO 7965WX", cores: 24, base: 4.2, boost: 5.3, l3: 128, tdp: 350, msrp: 2649, release: "2023-11-21" }),
  threadripper({ pro: false, slug: "amd-threadripper-7980x", model: "Ryzen Threadripper 7980X", cores: 64, base: 3.2, boost: 5.1, l3: 256, tdp: 350, msrp: 4999, release: "2023-11-21" }),
  threadripper({ pro: false, slug: "amd-threadripper-7970x", model: "Ryzen Threadripper 7970X", cores: 32, base: 4.0, boost: 5.3, l3: 128, tdp: 350, msrp: 2499, release: "2023-11-21" }),
  threadripper({ pro: false, slug: "amd-threadripper-7960x", model: "Ryzen Threadripper 7960X", cores: 24, base: 4.2, boost: 5.3, l3: 128, tdp: 350, msrp: 1499, release: "2023-11-21" }),

  // --- Intel Xeon Scalable 4th Gen (Sapphire Rapids) --------------------
  intel({ slug: "intel-xeon-platinum-8480plus", model: "Xeon Platinum 8480+", family: "xeon-sp-4", line: "Intel Xeon Scalable", series: "4th Gen Xeon Scalable", codename: "Sapphire Rapids", arch: "Golden Cove", socket: "LGA4677", cores: 56, threads: 112, base: 2.0, boost: 3.8, l3: 105, tdp: 350, maxSockets: 2, link: "UPI 2.0 (4 links)", mem: SPR_MEM(4800), pcie: SPR_PCIE, isa: SPR_ISA, msrp: 10710, release: "2023-01-10", sample: 9800 }),
  intel({ slug: "intel-xeon-platinum-8468", model: "Xeon Platinum 8468", family: "xeon-sp-4", line: "Intel Xeon Scalable", series: "4th Gen Xeon Scalable", codename: "Sapphire Rapids", arch: "Golden Cove", socket: "LGA4677", cores: 48, threads: 96, base: 2.1, boost: 3.8, l3: 105, tdp: 350, maxSockets: 2, link: "UPI 2.0 (4 links)", mem: SPR_MEM(4800), pcie: SPR_PCIE, isa: SPR_ISA, msrp: 7214, release: "2023-01-10", sample: 6700 }),
  intel({ slug: "intel-xeon-gold-6430", model: "Xeon Gold 6430", family: "xeon-sp-4", line: "Intel Xeon Scalable", series: "4th Gen Xeon Scalable", codename: "Sapphire Rapids", arch: "Golden Cove", socket: "LGA4677", cores: 32, threads: 64, base: 2.1, boost: 3.4, l3: 60, tdp: 270, maxSockets: 2, link: "UPI 2.0 (3 links)", mem: SPR_MEM(4400), pcie: SPR_PCIE, isa: SPR_ISA, msrp: 2128, release: "2023-01-10", sample: 2050 }),
  // --- Intel Xeon Scalable 5th Gen (Emerald Rapids) ----------------------
  intel({ slug: "intel-xeon-platinum-8592plus", model: "Xeon Platinum 8592+", family: "xeon-sp-5", line: "Intel Xeon Scalable", series: "5th Gen Xeon Scalable", codename: "Emerald Rapids", arch: "Raptor Cove", socket: "LGA4677", cores: 64, threads: 128, base: 1.9, boost: 3.9, l3: 320, tdp: 350, maxSockets: 2, link: "UPI 2.0 (4 links)", mem: SPR_MEM(5600), pcie: SPR_PCIE, isa: EMR_ISA, msrp: 11600, release: "2023-12-14", sample: 11200 }),
  intel({ slug: "intel-xeon-gold-6548yplus", model: "Xeon Gold 6548Y+", family: "xeon-sp-5", line: "Intel Xeon Scalable", series: "5th Gen Xeon Scalable", codename: "Emerald Rapids", arch: "Raptor Cove", socket: "LGA4677", cores: 32, threads: 64, base: 2.5, boost: 4.1, l3: 60, tdp: 250, maxSockets: 2, link: "UPI 2.0 (3 links)", mem: SPR_MEM(5200), pcie: SPR_PCIE, isa: EMR_ISA, msrp: 3726, release: "2023-12-14", sample: 3600 }),
  intel({ slug: "intel-xeon-silver-4514y", model: "Xeon Silver 4514Y", family: "xeon-sp-5", line: "Intel Xeon Scalable", series: "5th Gen Xeon Scalable", codename: "Emerald Rapids", arch: "Raptor Cove", socket: "LGA4677", cores: 16, threads: 32, base: 2.0, boost: 3.4, l3: 30, tdp: 150, maxSockets: 2, link: "UPI 2.0 (2 links)", mem: SPR_MEM(4400), pcie: SPR_PCIE, isa: EMR_ISA, msrp: 780, release: "2023-12-14", sample: 760 }),
  // --- Intel Xeon 6 ------------------------------------------------------
  intel({
    slug: "intel-xeon-6980p", model: "Xeon 6980P", family: "xeon-6-6900", line: "Intel Xeon 6", series: "Xeon 6900P", codename: "Granite Rapids-AP", arch: "Redwood Cove (P-core)", socket: "LGA7529",
    cores: 128, threads: 256, base: 2.0, boost: 3.9, l3: 504, tdp: 500, maxSockets: 2, link: "UPI 2.0 (6 links)",
    mem: { generation: "DDR5", channels: 12, types: ["RDIMM", "3DS-RDIMM", "MRDIMM"], maxSpeedMT: 6400, mrdimmSpeedMT: 8800, maxCapacityGB: null, ecc: "supported" },
    pcie: { gen: 5, lanes: 96, secondaryGen: null, secondaryLanes: null, lanes2P: 192, note: "96 PCIe 5.0 / CXL 2.0 lanes per socket" },
    isa: GNR_ISA, msrp: 17800, msrpNote: "Intel RCP at launch (later reduced)", release: "2024-09-24", sample: 12500, status: "INCOMPLETE",
    notes: "Maximum memory capacity per socket is not recorded in our data.",
  }),
  intel({
    slug: "intel-xeon-6780e", model: "Xeon 6780E", family: "xeon-6-6700", line: "Intel Xeon 6", series: "Xeon 6700E", codename: "Sierra Forest", arch: "Crestmont (E-core)", socket: "LGA4710",
    cores: 144, threads: 144, base: 2.2, boost: 3.0, l3: 108, tdp: 330, maxSockets: 2, link: "UPI 2.0",
    mem: { generation: "DDR5", channels: 8, types: ["RDIMM", "3DS-RDIMM"], maxSpeedMT: 6400, mrdimmSpeedMT: null, maxCapacityGB: null, ecc: "supported" },
    pcie: { gen: 5, lanes: 88, secondaryGen: null, secondaryLanes: null, lanes2P: 136, note: "88 PCIe 5.0 / CXL 2.0 lanes per socket" },
    isa: SRF_ISA, msrp: 11350, release: "2024-06-04", sample: 10200, status: "INCOMPLETE",
    notes: "E-core part without Hyper-Threading or AVX-512. Maximum memory capacity per socket is not recorded in our data.",
  }),
  // --- Intel Xeon W --------------------------------------------------------
  intel({
    slug: "intel-xeon-w9-3495x", model: "Xeon w9-3495X", family: "xeon-w-3400", line: "Intel Xeon W", series: "Xeon W-3400", codename: "Sapphire Rapids", arch: "Golden Cove", socket: "LGA4677",
    cores: 56, threads: 112, base: 1.9, boost: 4.8, l3: 105, tdp: 350, maxSockets: 1, link: null,
    mem: { generation: "DDR5", channels: 8, types: ["RDIMM"], maxSpeedMT: 4800, mrdimmSpeedMT: null, maxCapacityGB: 4096, ecc: "supported" },
    pcie: { gen: 5, lanes: 112, secondaryGen: null, secondaryLanes: null, lanes2P: null, note: "112 PCIe 5.0 lanes" },
    isa: SPR_ISA, msrp: 5889, release: "2023-02-15", sample: 5600,
  }),
  intel({
    slug: "intel-xeon-w7-3465x", model: "Xeon w7-3465X", family: "xeon-w-3400", line: "Intel Xeon W", series: "Xeon W-3400", codename: "Sapphire Rapids", arch: "Golden Cove", socket: "LGA4677",
    cores: 28, threads: 56, base: 2.5, boost: 4.8, l3: 75, tdp: 300, maxSockets: 1, link: null,
    mem: { generation: "DDR5", channels: 8, types: ["RDIMM"], maxSpeedMT: 4800, mrdimmSpeedMT: null, maxCapacityGB: 4096, ecc: "supported" },
    pcie: { gen: 5, lanes: 112, secondaryGen: null, secondaryLanes: null, lanes2P: null, note: "112 PCIe 5.0 lanes" },
    isa: SPR_ISA, msrp: 2889, release: "2023-02-15", sample: 2750,
  }),
  intel({
    slug: "intel-xeon-w7-2495x", model: "Xeon w7-2495X", family: "xeon-w-2400", line: "Intel Xeon W", series: "Xeon W-2400", codename: "Sapphire Rapids", arch: "Golden Cove", socket: "LGA4677",
    cores: 24, threads: 48, base: 2.5, boost: 4.8, l3: 45, tdp: 225, maxSockets: 1, link: null,
    mem: { generation: "DDR5", channels: 4, types: ["RDIMM"], maxSpeedMT: 4800, mrdimmSpeedMT: null, maxCapacityGB: 2048, ecc: "supported" },
    pcie: { gen: 5, lanes: 64, secondaryGen: null, secondaryLanes: null, lanes2P: null, note: "64 PCIe 5.0 lanes" },
    isa: SPR_ISA, msrp: 2189, release: "2023-02-15", sample: 2050,
  }),
  intel({
    slug: "intel-xeon-w5-2455x", model: "Xeon w5-2455X", family: "xeon-w-2400", line: "Intel Xeon W", series: "Xeon W-2400", codename: "Sapphire Rapids", arch: "Golden Cove", socket: "LGA4677",
    cores: 12, threads: 24, base: 3.2, boost: 4.6, l3: 30, tdp: 200, maxSockets: 1, link: null,
    mem: { generation: "DDR5", channels: 4, types: ["RDIMM"], maxSpeedMT: 4800, mrdimmSpeedMT: null, maxCapacityGB: 2048, ecc: "supported" },
    pcie: { gen: 5, lanes: 64, secondaryGen: null, secondaryLanes: null, lanes2P: null, note: "64 PCIe 5.0 lanes" },
    isa: SPR_ISA, msrp: 1039, release: "2023-02-15", sample: 990,
  }),
  // --- Intel Xeon E-2400 ---------------------------------------------------
  ...(
    [
      ["intel-xeon-e-2488", "Xeon E-2488", 8, 16, 3.2, 5.6, 24, 95, 606, 679, "https://www.intel.com/content/www/us/en/products/sku/236182.html"],
      ["intel-xeon-e-2468", "Xeon E-2468", 8, 16, 2.6, 5.2, 24, 65, 426, 426, "https://www.intel.com/content/www/us/en/products/sku/236184.html"],
      ["intel-xeon-e-2436", "Xeon E-2436", 6, 12, 2.9, 5.0, 18, 65, 319, 319, "https://www.intel.com/content/www/us/en/products/sku/236190.html"],
    ] as const
  ).map(([slug, model, cores, threads, base, boost, l3, tdp, msrp, sample, url]) =>
    intel({
      slug, model, family: "xeon-e-2400", line: "Intel Xeon E", series: "Xeon E-2400", codename: "Raptor Lake-E", arch: "Raptor Cove", socket: "LGA1700",
      cores, threads, base, boost, l3, tdp, maxSockets: 1, link: null,
      mem: { generation: "DDR5", channels: 2, types: ["UDIMM"], maxSpeedMT: 4800, mrdimmSpeedMT: null, maxCapacityGB: 128, ecc: "supported" },
      pcie: { gen: 5, lanes: 16, secondaryGen: 4, secondaryLanes: 4, lanes2P: null, note: "16 PCIe 5.0 + 4 PCIe 4.0 CPU lanes" },
      igpu: { present: null, name: null },
      isa: RPL_ISA, msrp, msrpNote: "Launch list price reported at announcement", release: "2023-11", sample,
      sources: [{ label: "Intel product page", url }], status: "INCOMPLETE",
      notes: "Requires a C262/C266 chipset board; W680 and consumer chipsets do not support Xeon E-2400. Integrated graphics presence not recorded in our data.",
    }),
  ),
  // --- Intel Core (entry servers) -----------------------------------------
  intel({
    slug: "intel-core-i9-14900k", model: "Core i9-14900K", family: "core-14", line: "Intel Core", series: "Core 14th Gen", codename: "Raptor Lake Refresh", arch: "Raptor Cove + Gracemont", socket: "LGA1700",
    cores: 24, threads: 32, coreConfig: "8P + 16E", base: 3.2, boost: 6.0, l3: 36, tdp: 125, maxSockets: 1, link: null,
    mem: { generation: "DDR5", channels: 2, types: ["UDIMM"], maxSpeedMT: 5600, mrdimmSpeedMT: null, maxCapacityGB: 192, ecc: "supported" },
    pcie: { gen: 5, lanes: 16, secondaryGen: 4, secondaryLanes: 4, lanes2P: null, note: "16 PCIe 5.0 + 4 PCIe 4.0; ECC requires a W680 board" },
    igpu: { present: true, name: "Intel UHD Graphics 770" },
    isa: RPL_ISA, msrp: 589, release: "2023-10-17", sample: 549,
    notes: "Base TDP 125 W; maximum turbo power 253 W. Supports DDR4 or DDR5 depending on the board.",
  }),
  intel({
    slug: "intel-core-i5-14500", model: "Core i5-14500", family: "core-14", line: "Intel Core", series: "Core 14th Gen", codename: "Raptor Lake Refresh", arch: "Raptor Cove + Gracemont", socket: "LGA1700",
    cores: 14, threads: 20, coreConfig: "6P + 8E", base: 2.6, boost: 5.0, l3: 24, tdp: 65, maxSockets: 1, link: null,
    mem: { generation: "DDR5", channels: 2, types: ["UDIMM"], maxSpeedMT: 5600, mrdimmSpeedMT: null, maxCapacityGB: 192, ecc: "supported" },
    pcie: { gen: 5, lanes: 16, secondaryGen: 4, secondaryLanes: 4, lanes2P: null, note: "16 PCIe 5.0 + 4 PCIe 4.0; ECC requires a W680 board" },
    igpu: { present: true, name: "Intel UHD Graphics 770" },
    isa: RPL_ISA, msrp: 232, release: "2024-01-08", sample: 219,
    notes: "Base TDP 65 W; maximum turbo power 154 W.",
  }),
]);
