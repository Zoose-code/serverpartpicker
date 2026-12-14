/**
 * Featured example builds. They are seeded read-only (no owner token); visitors
 * clone them to edit. Compatibility results are NOT stored here: they are
 * computed by the engine every time a build is viewed.
 */
export interface SeedBuild {
  id: string;
  name: string;
  description: string;
  useCase: "ai" | "homelab" | "workstation" | "storage" | "virtualization" | "general";
  inputVoltage: number;
  aiMode: boolean;
  items: Array<[slug: string, quantity: number]>;
}

export const FEATURED_BUILDS: SeedBuild[] = [
  {
    id: "ai-2p-epyc",
    name: "Dual EPYC 9005 AI inference node",
    description:
      "Two EPYC 9355 CPUs on a Gigabyte MZ73-LM0 rev. 3 in a Supermicro SC747 GPU chassis, 12 channels of DDR5-6400 RDIMM per socket, two NVIDIA H100 NVL cards (one per CPU), a 400 Gb/s ConnectX-7 for scale-out and the chassis' redundant 2000 W supplies.",
    useCase: "ai",
    inputVoltage: 230,
    aiMode: true,
    items: [
      ["amd-epyc-9355", 2],
      ["gigabyte-mz73-lm0-rev3", 1],
      ["kingston-ksm64r52bd4-64md", 24],
      ["nvidia-h100-nvl", 2],
      ["samsung-pm9a3-1-92tb-m2", 1],
      ["samsung-pm893-3-84tb", 4],
      ["nvidia-connectx-7-mcx75310aas-neat", 1],
      ["supermicro-sc747btq-r2k04b", 1],
      ["arctic-freezer-4u-sp5", 2],
    ],
  },
  {
    id: "homelab-epyc-4004",
    name: "Quiet homelab NAS / hypervisor (EPYC 4004)",
    description:
      "An AM5-based EPYC 4464P on a Supermicro H13SAE-MF with ECC UDIMMs, a mirrored-ready boot SSD, four 24 TB SATA drives and 10 GbE SFP+, in a large quiet tower.",
    useCase: "homelab",
    inputVoltage: 230,
    aiMode: false,
    items: [
      ["amd-epyc-4464p", 1],
      ["supermicro-h13sae-mf", 1],
      ["kingston-ksm56e46bd8km-32ha", 2],
      ["samsung-pm9a3-1-92tb-m2", 1],
      ["seagate-exos-x24-24tb-sata", 4],
      ["intel-x710-da2", 1],
      ["fractal-design-define-7-xl", 1],
      ["seasonic-focus-gx-1000-atx3", 1],
      ["noctua-nh-d15-g2", 1],
    ],
  },
  {
    id: "ws-tr-pro",
    name: "Threadripper PRO dual-GPU workstation",
    description:
      "Threadripper PRO 7975WX on an ASUS Pro WS WRX90E-SAGE SE with eight channels of DDR5-4800 RDIMM, two RTX 6000 Ada cards and a 1600 W Titanium PSU.",
    useCase: "workstation",
    inputVoltage: 230,
    aiMode: true,
    items: [
      ["amd-threadripper-pro-7975wx", 1],
      ["asus-pro-ws-wrx90e-sage-se", 1],
      ["samsung-m321r8ga0bb0-cqk", 8],
      ["nvidia-rtx-6000-ada", 2],
      ["samsung-990-pro-2tb", 2],
      ["fractal-design-define-7-xl", 1],
      ["seasonic-prime-tx-1600", 1],
      ["noctua-nh-u14s-tr5-sp6", 1],
    ],
  },
  {
    id: "storage-24bay",
    name: "24-bay SAS storage server (EPYC 9124)",
    description:
      "A single-socket EPYC 9124 in a Supermicro 4U 24-bay chassis with a SAS3 expander backplane, driven by a Broadcom HBA 9500-16i. 25 GbE uplinks.",
    useCase: "storage",
    inputVoltage: 230,
    aiMode: false,
    items: [
      ["amd-epyc-9124", 1],
      ["supermicro-h13ssl-n", 1],
      ["micron-mtc20f2085s1rc48ba1", 12],
      ["seagate-exos-x20-20tb-sas", 24],
      ["samsung-pm9a3-1-92tb-m2", 2],
      ["broadcom-hba-9500-16i", 1],
      ["nvidia-connectx-6-lx-mcx631102an-adat", 1],
      ["supermicro-cse-846be1c-r1k23b", 1],
      ["arctic-freezer-4u-sp5", 1],
    ],
  },
  {
    id: "demo-common-mistakes",
    name: "Example: what the checker catches",
    description:
      "A deliberately broken configuration showing the kinds of problem the compatibility engine detects: two CPUs on a single-socket board, unbuffered DIMMs on an RDIMM-only platform, an SXM module in a PCIe build, SAS drives with no SAS controller, a consumer GPU and a tower cooler in a 1U chassis.",
    useCase: "general",
    inputVoltage: 120,
    aiMode: true,
    items: [
      ["amd-epyc-9654", 2],
      ["supermicro-h13ssl-n", 1],
      ["kingston-ksm56e46bd8km-32ha", 8],
      ["nvidia-h100-sxm5-80gb", 1],
      ["nvidia-geforce-rtx-4090-fe", 1],
      ["seagate-exos-x20-20tb-sas", 4],
      ["supermicro-cse-813mf2tqc4-r407cb", 1],
      ["noctua-nh-u14s-tr5-sp6", 1],
    ],
  },
];
