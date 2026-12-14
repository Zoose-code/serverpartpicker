import type { StorageSpecs } from "../../src/lib/domain/specs";
import { products, type SeedInput } from "./types";

type Drive = SeedInput<"storage">;

const base: Omit<StorageSpecs, "kind" | "interface" | "interfaceDetail" | "formFactor" | "connector" | "capacityTB" | "segment"> = {
  pcieGen: null,
  pcieLanes: null,
  heightMm: null,
  seqReadMBs: null,
  seqWriteMBs: null,
  randReadKIops: null,
  randWriteKIops: null,
  enduranceDwpd: null,
  enduranceTbw: null,
  workloadTbYr: null,
  rpm: null,
  cacheMB: null,
  powerActiveW: null,
  plp: null,
  nand: null,
};

const drive = (d: Drive) => d;

const exos = (slug: string, model: string, pn: string, tb: number, iface: "SATA" | "SAS", mbs: number, cache: number, sample: number): Drive =>
  drive({
    slug, subtype: iface === "SAS" ? "SAS HDD" : "SATA HDD", manufacturer: "seagate", model, partNumber: pn, series: "Exos",
    specStatus: "COMPILED", sources: [{ label: "Seagate (Exos datasheets)", url: "https://www.seagate.com" }],
    sample: { priceUsd: sample, availability: "IN_STOCK" },
    specs: { ...base, kind: "HDD", interface: iface, interfaceDetail: iface === "SAS" ? "SAS 12Gb/s" : "SATA 6Gb/s", formFactor: '3.5"', connector: iface === "SAS" ? "SAS" : "SATA", capacityTB: tb, seqReadMBs: mbs, seqWriteMBs: mbs, rpm: 7200, cacheMB: cache, workloadTbYr: 550, segment: "enterprise" },
  });

const ultrastar = (slug: string, model: string, pn: string, tb: number, sample: number): Drive =>
  drive({
    slug, subtype: "SATA HDD", manufacturer: "western-digital", model, partNumber: pn, series: "Ultrastar DC",
    specStatus: "COMPILED", sources: [{ label: "Western Digital (Ultrastar datasheets)", url: "https://www.westerndigital.com" }],
    sample: { priceUsd: sample, availability: "IN_STOCK" },
    specs: { ...base, kind: "HDD", interface: "SATA", interfaceDetail: "SATA 6Gb/s", formFactor: '3.5"', connector: "SATA", capacityTB: tb, seqReadMBs: 269, seqWriteMBs: 269, rpm: 7200, cacheMB: 512, workloadTbYr: 550, segment: "enterprise" },
  });

export const STORAGE = products("storage", [
  drive({
    slug: "samsung-pm9a3-3-84tb-u2", subtype: "U.2 NVMe SSD", manufacturer: "samsung", model: "PM9A3 3.84TB U.2", partNumber: "MZQL23T8HCLS-00A07", series: "PM9A3",
    specStatus: "COMPILED", sources: [{ label: "Samsung Semiconductor (PM9A3)", url: "https://semiconductor.samsung.com" }],
    sample: { priceUsd: 520, availability: "IN_STOCK" },
    specs: { ...base, kind: "SSD", interface: "NVMe", interfaceDetail: "PCIe 4.0 x4 NVMe", pcieGen: 4, pcieLanes: 4, formFactor: '2.5"', connector: "U.2", heightMm: 7, capacityTB: 3.84, seqReadMBs: 6900, seqWriteMBs: 4100, randReadKIops: 1000, randWriteKIops: 180, enduranceDwpd: 1, plp: true, nand: "TLC", segment: "datacenter" },
  }),
  drive({
    slug: "samsung-pm1743-7-68tb-u2", subtype: "U.2 NVMe SSD", manufacturer: "samsung", model: "PM1743 7.68TB U.2", partNumber: "MZWLO7T6HBLA-00A07", series: "PM1743",
    specStatus: "INCOMPLETE", sources: [{ label: "Samsung PM1743 white paper", url: "https://download.semiconductor.samsung.com/resources/white-paper/PM1743_White_Paper_240510_10139503062424.pdf" }],
    notes: "PCIe 5.0 enterprise SSD. Capacity-specific U.2 performance figures are not recorded in our data.",
    sample: { priceUsd: 1450, availability: "IN_STOCK" },
    specs: { ...base, kind: "SSD", interface: "NVMe", interfaceDetail: "PCIe 5.0 x4 NVMe", pcieGen: 5, pcieLanes: 4, formFactor: '2.5"', connector: "U.2", heightMm: 15, capacityTB: 7.68, enduranceDwpd: 1, plp: true, nand: "TLC", segment: "enterprise" },
  }),
  drive({
    slug: "samsung-pm1743-7-68tb-e3s", subtype: "E3.S NVMe SSD", manufacturer: "samsung", model: "PM1743 7.68TB E3.S", partNumber: "MZ3LO7T6HBLT-00A07", series: "PM1743",
    specStatus: "INCOMPLETE", sources: [{ label: "Exxact listing (MZ3LO7T6HBLT-00A07)", url: "https://www.exxactcorp.com/Samsung-MZ3LO7T6HBLT-00A07-E7430697" }],
    notes: "EDSFF E3.S 1T (7.5 mm). Requires an EDSFF backplane.",
    sample: { priceUsd: 1500, availability: "LIMITED" },
    specs: { ...base, kind: "SSD", interface: "NVMe", interfaceDetail: "PCIe 5.0 x4 NVMe", pcieGen: 5, pcieLanes: 4, formFactor: "E3.S", connector: "EDSFF", heightMm: 7.5, capacityTB: 7.68, enduranceDwpd: 1, plp: true, nand: "TLC", segment: "enterprise" },
  }),
  drive({
    slug: "micron-7450-pro-3-84tb-u3", subtype: "U.3 NVMe SSD", manufacturer: "micron", model: "7450 PRO 3.84TB U.3", partNumber: "MTFDKCC3T8TFR-1BC1ZABYYR", series: "7450 PRO",
    specStatus: "CROSS_CHECKED",
    sources: [
      { label: "StorageReview 7450 specification table", url: "https://www.storagereview.com/news/micron-7450-ssd-announced" },
      { label: "Thinkmate listing", url: "https://www.thinkmate.com/product/micron/mtfdkcc3t8tfr-1bc1zabyyr" },
    ],
    notes: "U.3 drives also work in U.2 (NVMe-only) bays; endurance listed as 7,300 TBW (4K random) by one distributor.",
    sample: { priceUsd: 480, availability: "IN_STOCK" },
    specs: { ...base, kind: "SSD", interface: "NVMe", interfaceDetail: "PCIe 4.0 x4 NVMe", pcieGen: 4, pcieLanes: 4, formFactor: '2.5"', connector: "U.3", heightMm: 15, capacityTB: 3.84, seqReadMBs: 6800, seqWriteMBs: 5300, randReadKIops: 1000, randWriteKIops: 180, enduranceDwpd: 1, enduranceTbw: 7300, plp: true, nand: "TLC", segment: "datacenter" },
  }),
  drive({
    slug: "solidigm-d5-p5336-61-44tb", subtype: "U.2 NVMe SSD", manufacturer: "solidigm", model: "D5-P5336 61.44TB U.2", series: "D5-P5336",
    specStatus: "INCOMPLETE",
    sources: [{ label: "Solidigm D5-P5336 product brief", url: "https://solidigm.com/products/data-center/product-briefs/d5-p5336-product-brief.html" }],
    notes: "High-capacity QLC drive for read-heavy workloads; 65.2 PBW rated endurance. Write and random performance not recorded.",
    sample: { priceUsd: 6900, availability: "LIMITED" },
    specs: { ...base, kind: "SSD", interface: "NVMe", interfaceDetail: "PCIe 4.0 x4 NVMe", pcieGen: 4, pcieLanes: 4, formFactor: '2.5"', connector: "U.2", heightMm: 15, capacityTB: 61.44, seqReadMBs: 7000, enduranceDwpd: 0.58, enduranceTbw: 65200, powerActiveW: 25, plp: true, nand: "QLC", segment: "datacenter" },
  }),
  drive({
    slug: "samsung-pm893-3-84tb", subtype: "SATA SSD", manufacturer: "samsung", model: "PM893 3.84TB", partNumber: "MZ7L33T8HBLT-00A07", series: "PM893",
    specStatus: "CROSS_CHECKED", sources: [{ label: "Lenovo Press: ThinkSystem PM893", url: "https://lenovopress.lenovo.com/lp1542-thinksystem-pm893-read-intensive-sata-6gb-ssd" }],
    sample: { priceUsd: 380, availability: "IN_STOCK" },
    specs: { ...base, kind: "SSD", interface: "SATA", interfaceDetail: "SATA 6Gb/s", formFactor: '2.5"', connector: "SATA", heightMm: 7, capacityTB: 3.84, seqReadMBs: 550, seqWriteMBs: 520, randReadKIops: 98, randWriteKIops: 30, enduranceDwpd: 1, enduranceTbw: 7008, plp: true, nand: "TLC", segment: "datacenter" },
  }),
  drive({
    slug: "samsung-pm1653-3-84tb", subtype: "SAS SSD", manufacturer: "samsung", model: "PM1653 3.84TB SAS 24G", partNumber: "MZILG3T8HCLS-00A07", series: "PM1653",
    specStatus: "INCOMPLETE", notes: "24G SAS SSD. Performance figures not recorded in our data.",
    sample: { priceUsd: 900, availability: "LIMITED" },
    specs: { ...base, kind: "SSD", interface: "SAS", interfaceDetail: "SAS 24Gb/s", formFactor: '2.5"', connector: "SAS", heightMm: 15, capacityTB: 3.84, enduranceDwpd: 1, plp: true, segment: "enterprise" },
  }),
  exos("seagate-exos-x20-20tb-sata", "Exos X20 20TB SATA", "ST20000NM007D", 20, "SATA", 285, 256, 380),
  exos("seagate-exos-x20-20tb-sas", "Exos X20 20TB SAS", "ST20000NM002D", 20, "SAS", 285, 256, 400),
  exos("seagate-exos-x24-24tb-sata", "Exos X24 24TB SATA", "ST24000NM002H", 24, "SATA", 285, 512, 470),
  ultrastar("wd-ultrastar-dc-hc550-18tb", "Ultrastar DC HC550 18TB SATA", "WUH721818ALE6L4", 18, 320),
  ultrastar("wd-ultrastar-dc-hc560-20tb", "Ultrastar DC HC560 20TB SATA", "WUH722020BLE6L4", 20, 360),
  drive({
    slug: "samsung-990-pro-2tb", subtype: "M.2 NVMe SSD", manufacturer: "samsung", model: "990 PRO 2TB", partNumber: "MZ-V9P2T0", series: "990 PRO",
    specStatus: "COMPILED", sources: [{ label: "Samsung Semiconductor (990 PRO)", url: "https://semiconductor.samsung.com" }],
    notes: "Consumer drive without power-loss protection; suitable as a homelab boot drive.",
    sample: { priceUsd: 170, availability: "IN_STOCK" },
    specs: { ...base, kind: "SSD", interface: "NVMe", interfaceDetail: "PCIe 4.0 x4 NVMe", pcieGen: 4, pcieLanes: 4, formFactor: "M.2 2280", connector: "M.2 M-key", capacityTB: 2, seqReadMBs: 7450, seqWriteMBs: 6900, randReadKIops: 1400, randWriteKIops: 1550, enduranceTbw: 1200, plp: false, nand: "TLC", segment: "consumer" },
  }),
  drive({
    slug: "samsung-pm9a3-1-92tb-m2", subtype: "M.2 NVMe SSD", manufacturer: "samsung", model: "PM9A3 1.92TB M.2 22110", partNumber: "MZ1L21T9HCLS-00A07", series: "PM9A3",
    specStatus: "INCOMPLETE", notes: "Enterprise M.2 boot/cache drive with PLP. Performance figures not recorded in our data.",
    sample: { priceUsd: 280, availability: "IN_STOCK" },
    specs: { ...base, kind: "SSD", interface: "NVMe", interfaceDetail: "PCIe 4.0 x4 NVMe", pcieGen: 4, pcieLanes: 4, formFactor: "M.2 22110", connector: "M.2 M-key", capacityTB: 1.92, enduranceDwpd: 1, plp: true, nand: "TLC", segment: "datacenter" },
  }),
]);
