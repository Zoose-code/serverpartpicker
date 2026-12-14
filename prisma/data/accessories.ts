import type { AccessorySpecs } from "../../src/lib/domain/specs";
import { products } from "./types";

const none: Omit<AccessorySpecs, "kind"> = {
  requiresSlot: false,
  pcieGen: null,
  pcieLanes: null,
  lowProfileBracket: false,
  internalPorts: null,
  externalPorts: null,
  connectors: null,
  protocols: [],
  maxNvmeDrives: null,
  maxDevices: null,
  cacheGB: null,
  raidLevels: [],
  m2Slots: null,
  requiresBifurcation: false,
  bmcHeader: null,
  switch: null,
  rack: null,
  maxPowerW: null,
};
const BRCM = { label: "Broadcom storage adapters", url: "https://www.broadcom.com" };

export const ACCESSORIES = products("accessory", [
  {
    slug: "broadcom-megaraid-9560-16i", subtype: "RAID controller", manufacturer: "broadcom", model: "MegaRAID 9560-16i", series: "MegaRAID 9500",
    specStatus: "COMPILED", sources: [BRCM], sample: { priceUsd: 1100, availability: "IN_STOCK" },
    notes: "Tri-mode (SAS/SATA/NVMe) RAID controller with 8 GB cache. NVMe drives attach through U.3 tri-mode backplanes.",
    specs: { ...none, kind: "RAID controller", requiresSlot: true, pcieGen: 4, pcieLanes: 8, lowProfileBracket: true, internalPorts: 16, connectors: "2× SFF-8654 (SlimSAS x8)", protocols: ["SAS", "SATA", "NVMe"], maxNvmeDrives: 4, cacheGB: 8, raidLevels: ["0", "1", "5", "6", "10", "50", "60"] },
  },
  {
    slug: "broadcom-hba-9500-16i", subtype: "HBA", manufacturer: "broadcom", model: "HBA 9500-16i", series: "HBA 9500",
    specStatus: "COMPILED", sources: [BRCM], sample: { priceUsd: 650, availability: "IN_STOCK" },
    notes: "Tri-mode host bus adapter (IT mode, no RAID).",
    specs: { ...none, kind: "HBA", requiresSlot: true, pcieGen: 4, pcieLanes: 8, lowProfileBracket: true, internalPorts: 16, connectors: "2× SFF-8654 (SlimSAS x8)", protocols: ["SAS", "SATA", "NVMe"], maxNvmeDrives: 4 },
  },
  {
    slug: "broadcom-hba-9400-8i", subtype: "HBA", manufacturer: "broadcom", model: "HBA 9400-8i", series: "HBA 9400",
    specStatus: "COMPILED", sources: [BRCM], sample: { priceUsd: 280, availability: "IN_STOCK" },
    specs: { ...none, kind: "HBA", requiresSlot: true, pcieGen: 3, pcieLanes: 8, lowProfileBracket: true, internalPorts: 8, connectors: "2× SFF-8643 (Mini-SAS HD)", protocols: ["SAS", "SATA"] },
  },
  {
    slug: "broadcom-sas-9300-8i", subtype: "HBA", manufacturer: "broadcom", model: "SAS 9300-8i", series: "SAS 9300",
    specStatus: "COMPILED", sources: [BRCM], sample: { priceUsd: 110, availability: "DISCONTINUED" },
    notes: "End-of-life 12Gb/s SAS HBA, popular for ZFS/TrueNAS in IT mode.",
    specs: { ...none, kind: "HBA", requiresSlot: true, pcieGen: 3, pcieLanes: 8, lowProfileBracket: true, internalPorts: 8, connectors: "2× SFF-8643 (Mini-SAS HD)", protocols: ["SAS", "SATA"] },
  },
  {
    slug: "intel-res3tv360", subtype: "SAS expander", manufacturer: "intel", model: "RAID Expander RES3TV360", partNumber: "RES3TV360",
    specStatus: "INCOMPLETE", sample: { priceUsd: 350, availability: "LIMITED" },
    notes: "12Gb/s SAS expander card (36 ports). Must be connected to a SAS HBA or RAID controller.",
    specs: { ...none, kind: "SAS expander", requiresSlot: false, pcieLanes: 0, internalPorts: 36, protocols: ["SAS", "SATA"] },
  },
  {
    slug: "asus-asmb11-ikvm", subtype: "BMC module", manufacturer: "asus", model: "ASMB11-iKVM", partNumber: "ASMB11-iKVM",
    specStatus: "COMPILED", sample: { priceUsd: 90, availability: "IN_STOCK" },
    notes: "Add-on BMC module for ASUS boards with an ASMB11 header.",
    specs: { ...none, kind: "BMC module", bmcHeader: "ASMB11" },
  },
  {
    slug: "asus-hyper-m2-x16-gen5", subtype: "NVMe adapter", manufacturer: "asus", model: "Hyper M.2 x16 Gen5 Card",
    specStatus: "COMPILED", sample: { priceUsd: 80, availability: "IN_STOCK" },
    notes: "Passive 4× M.2 carrier; requires x4x4x4x4 slot bifurcation.",
    specs: { ...none, kind: "NVMe adapter", requiresSlot: true, pcieGen: 5, pcieLanes: 16, m2Slots: 4, requiresBifurcation: true },
  },
  {
    slug: "generic-pcie-4-x16-riser-200mm", subtype: "PCIe riser", manufacturer: "generic", model: "PCIe 4.0 x16 riser cable, 200 mm",
    specStatus: "COMPILED", sample: { priceUsd: 45, availability: "IN_STOCK" },
    notes: "Generic reference item (not a specific product).",
    specs: { ...none, kind: "PCIe riser", pcieGen: 4 },
  },
  {
    slug: "mikrotik-crs504-4xq-in", subtype: "Network switch", manufacturer: "mikrotik", model: "CRS504-4XQ-IN", partNumber: "CRS504-4XQ-IN",
    specStatus: "COMPILED", sample: { priceUsd: 800, availability: "IN_STOCK" },
    notes: "Compact 4-port 100 GbE switch; QSFP28 ports support 4× 25G/10G breakout.",
    specs: { ...none, kind: "Network switch", switch: { ports: [{ count: 4, speedGbps: 100, portType: "QSFP28" }], managed: true, rackUnits: 1, protocol: "Ethernet" } },
  },
  {
    slug: "mikrotik-crs326-24s-2q-rm", subtype: "Network switch", manufacturer: "mikrotik", model: "CRS326-24S+2Q+RM", partNumber: "CRS326-24S+2Q+RM",
    specStatus: "COMPILED", sample: { priceUsd: 550, availability: "IN_STOCK" },
    specs: { ...none, kind: "Network switch", switch: { ports: [{ count: 24, speedGbps: 10, portType: "SFP+" }, { count: 2, speedGbps: 40, portType: "QSFP+" }], managed: true, rackUnits: 1, protocol: "Ethernet" } },
  },
  {
    slug: "nvidia-quantum-2-qm9700", subtype: "Network switch", manufacturer: "nvidia", model: "Quantum-2 QM9700 NDR InfiniBand switch", partNumber: "MQM9700",
    specStatus: "COMPILED", sample: { priceUsd: 30000, availability: "LIMITED" },
    notes: "1U, 32 OSFP cages; each cage carries 2× 400 Gb/s NDR ports (64 NDR ports total).",
    specs: { ...none, kind: "Network switch", switch: { ports: [{ count: 32, speedGbps: 800, portType: "OSFP" }], managed: true, rackUnits: 1, protocol: "InfiniBand" } },
  },
  {
    slug: "generic-42u-4-post-rack", subtype: "Rack", manufacturer: "generic", model: "42U 4-post server rack (adjustable rails, up to 900 mm equipment depth)",
    specStatus: "COMPILED", sample: { priceUsd: 1200, availability: "IN_STOCK" },
    notes: "Generic reference item with representative dimensions (not a specific product).",
    specs: { ...none, kind: "Rack", rack: { units: 42, minDepthMm: 600, maxDepthMm: 900, postType: "4-post" } },
  },
  {
    slug: "generic-25u-shallow-rack", subtype: "Rack", manufacturer: "generic", model: "25U shallow 4-post rack (up to 600 mm equipment depth)",
    specStatus: "COMPILED", sample: { priceUsd: 400, availability: "IN_STOCK" },
    notes: "Generic reference item for homelabs (not a specific product). Many server chassis are deeper than 600 mm.",
    specs: { ...none, kind: "Rack", rack: { units: 25, minDepthMm: 400, maxDepthMm: 600, postType: "4-post" } },
  },
]);
