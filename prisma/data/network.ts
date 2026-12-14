import type { NetworkSpecs } from "../../src/lib/domain/specs";
import { products, type SeedInput, type Source } from "./types";

type Nic = SeedInput<"network">;
const NV_NET: Source = { label: "NVIDIA networking adapters", url: "https://www.nvidia.com/en-us/networking/" };
const INTEL_NET: Source = { label: "Intel Ethernet adapters (ARK)", url: "https://ark.intel.com" };
const BRCM: Source = { label: "Broadcom Ethernet / Emulex adapters", url: "https://www.broadcom.com" };

const nic = (
  slug: string,
  manufacturer: string,
  model: string,
  partNumber: string,
  subtype: string,
  specs: Partial<NetworkSpecs> & Pick<NetworkSpecs, "protocol" | "ports" | "portSpeedGbps" | "portType" | "pcieGen" | "pcieLanes">,
  sample: number,
  extra: Partial<Nic> = {},
): Nic => ({
  slug,
  subtype,
  manufacturer,
  model,
  partNumber,
  specStatus: "COMPILED",
  sources: [manufacturer === "intel" ? INTEL_NET : manufacturer === "broadcom" ? BRCM : NV_NET],
  sample: { priceUsd: sample, availability: "IN_STOCK" },
  ...extra,
  specs: {
    vpi: false,
    maxAggregateGbps: null,
    controller: null,
    lowProfileBracket: true,
    maxPowerW: null,
    features: [],
    transceivers: null,
    ...specs,
  },
});

export const NETWORK = products("network", [
  nic("intel-i350-t4", "intel", "Ethernet Server Adapter I350-T4", "I350T4V2", "1GbE NIC",
    { protocol: "Ethernet", ports: 4, portSpeedGbps: 1, portType: "RJ45", pcieGen: 2, pcieLanes: 4, controller: "Intel I350", features: ["SR-IOV", "VMDq"], transceivers: "RJ45 copper (Cat5e or better)" }, 150),
  nic("intel-x550-t2", "intel", "Ethernet Converged Network Adapter X550-T2", "X550T2", "10GbE NIC",
    { protocol: "Ethernet", ports: 2, portSpeedGbps: 10, portType: "RJ45", pcieGen: 3, pcieLanes: 4, controller: "Intel X550", features: ["SR-IOV", "NBASE-T (1/2.5/5/10G)"], transceivers: "RJ45 copper (Cat6a for 10GBASE-T at 100 m)" }, 300),
  nic("intel-x710-da2", "intel", "Ethernet Converged Network Adapter X710-DA2", "X710DA2", "10GbE NIC",
    { protocol: "Ethernet", ports: 2, portSpeedGbps: 10, portType: "SFP+", pcieGen: 3, pcieLanes: 8, controller: "Intel X710", features: ["SR-IOV", "VXLAN/GENEVE offload"], transceivers: "SFP+ optics or DAC (Intel-qualified modules recommended)" }, 280),
  nic("intel-e810-xxvda2", "intel", "Ethernet Network Adapter E810-XXVDA2", "E810XXVDA2", "25GbE NIC",
    { protocol: "Ethernet", ports: 2, portSpeedGbps: 25, portType: "SFP28", pcieGen: 4, pcieLanes: 8, controller: "Intel E810", features: ["SR-IOV", "RDMA (iWARP/RoCEv2)", "ADQ"], transceivers: "SFP28 optics/DAC; SFP+ for 10G" }, 380),
  nic("intel-e810-cqda2", "intel", "Ethernet Network Adapter E810-CQDA2", "E810CQDA2", "100GbE NIC",
    { protocol: "Ethernet", ports: 2, portSpeedGbps: 100, portType: "QSFP28", pcieGen: 4, pcieLanes: 16, maxAggregateGbps: 100, controller: "Intel E810", features: ["RDMA (iWARP/RoCEv2)", "ADQ", "SR-IOV"], transceivers: "QSFP28 optics/DAC" }, 750,
    { notes: "Total bandwidth is 100 Gb/s across both ports (the second port is for redundancy or split bandwidth)." }),
  nic("mellanox-connectx-3-pro-mcx314a-bcct", "mellanox", "ConnectX-3 Pro EN 40GbE", "MCX314A-BCCT", "40GbE NIC",
    { protocol: "Ethernet", ports: 2, portSpeedGbps: 40, portType: "QSFP+", pcieGen: 3, pcieLanes: 8, controller: "ConnectX-3 Pro", features: ["RoCE", "SR-IOV"], transceivers: "QSFP+ optics/DAC" }, 70,
    { notes: "End-of-life; common on the used market. A PCIe 3.0 x8 link (~63 Gb/s) cannot carry both 40 GbE ports at line rate.", sample: { priceUsd: 70, availability: "DISCONTINUED" } }),
  nic("mellanox-connectx-4-lx-mcx4121a-acat", "mellanox", "ConnectX-4 Lx EN 25GbE", "MCX4121A-ACAT", "25GbE NIC",
    { protocol: "Ethernet", ports: 2, portSpeedGbps: 25, portType: "SFP28", pcieGen: 3, pcieLanes: 8, controller: "ConnectX-4 Lx", features: ["RoCE v2", "SR-IOV"], transceivers: "SFP28 optics/DAC; SFP+ for 10G" }, 180),
  nic("nvidia-connectx-6-lx-mcx631102an-adat", "mellanox", "ConnectX-6 Lx 25GbE", "MCX631102AN-ADAT", "25GbE NIC",
    { protocol: "Ethernet", ports: 2, portSpeedGbps: 25, portType: "SFP28", pcieGen: 4, pcieLanes: 8, controller: "ConnectX-6 Lx", features: ["RoCE v2", "SR-IOV", "ASAP² OVS offload"], transceivers: "SFP28 optics/DAC" }, 450),
  nic("nvidia-connectx-6-dx-mcx623106an-cdat", "mellanox", "ConnectX-6 Dx 100GbE", "MCX623106AN-CDAT", "100GbE NIC",
    { protocol: "Ethernet", ports: 2, portSpeedGbps: 100, portType: "QSFP56", pcieGen: 4, pcieLanes: 16, controller: "ConnectX-6 Dx", features: ["RoCE v2", "GPUDirect RDMA", "SR-IOV", "ASAP² OVS offload"], transceivers: "QSFP56/QSFP28 optics or DAC" }, 1100,
    { notes: "PCIe 4.0 x16 (~252 Gb/s) comfortably carries 2× 100 GbE." }),
  nic("nvidia-connectx-6-vpi-mcx653106a-hdat", "mellanox", "ConnectX-6 VPI HDR 200Gb/s", "MCX653106A-HDAT", "InfiniBand adapter",
    { protocol: "InfiniBand", vpi: true, ports: 2, portSpeedGbps: 200, portType: "QSFP56", pcieGen: 4, pcieLanes: 16, controller: "ConnectX-6 VPI", features: ["HDR InfiniBand / 200GbE", "GPUDirect RDMA", "In-network computing (SHARP)"], transceivers: "QSFP56 HDR cables/optics" }, 1600,
    { notes: "Two 200 Gb/s ports exceed a PCIe 4.0 x16 link (~252 Gb/s); the second port is typically for redundancy." }),
  nic("nvidia-connectx-7-mcx75310aas-neat", "mellanox", "ConnectX-7 NDR 400Gb/s InfiniBand", "MCX75310AAS-NEAT", "InfiniBand adapter",
    { protocol: "InfiniBand", ports: 1, portSpeedGbps: 400, portType: "OSFP", pcieGen: 5, pcieLanes: 16, controller: "ConnectX-7", features: ["NDR InfiniBand", "GPUDirect RDMA", "SHARP"], transceivers: "OSFP NDR optics/cables" }, 2200,
    { notes: "Typical per-GPU scale-out NIC in AI clusters." }),
  nic("broadcom-p225p", "broadcom", "BCM957414A4142CC P225P 25GbE", "BCM957414A4142CC", "25GbE NIC",
    { protocol: "Ethernet", ports: 2, portSpeedGbps: 25, portType: "SFP28", pcieGen: 3, pcieLanes: 8, controller: "Broadcom BCM57414", features: ["RoCE v2", "SR-IOV"], transceivers: "SFP28 optics/DAC" }, 300, { specStatus: "INCOMPLETE", partNumber: null, model: "NetXtreme-E P225P 25GbE" }),
  nic("broadcom-p2100g", "broadcom", "NetXtreme-E P2100G 100GbE", "BCM957508-P2100G", "100GbE NIC",
    { protocol: "Ethernet", ports: 2, portSpeedGbps: 100, portType: "QSFP56", pcieGen: 4, pcieLanes: 16, controller: "Broadcom BCM57508", features: ["RoCE v2", "SR-IOV"], transceivers: "QSFP56/QSFP28 optics or DAC" }, 900),
  nic("broadcom-emulex-lpe35002-m2", "broadcom", "Emulex LPe35002-M2 32GFC", "LPe35002-M2", "Fibre Channel HBA",
    { protocol: "Fibre Channel", ports: 2, portSpeedGbps: 32, portType: "LC (FC SFP+)", pcieGen: 4, pcieLanes: 8, controller: "Emulex Gen 7", features: ["32GFC", "NVMe over FC"], transceivers: "32GFC SFP+ optics (LC)" }, 1300),
]);
