import { describe, expect, it } from "vitest";
import { FEATURED_BUILDS } from "../../../prisma/data/builds";
import { seedCatalog } from "../../../prisma/data/index";
import { evaluateBuild, evaluateCandidates, type BuildInput, type Evaluation } from "./index";

const catalog = seedCatalog();

function input(entries: Array<[string, number]>, inputVoltage = 230): BuildInput {
  return {
    inputVoltage,
    items: entries.map(([slug, quantity]) => {
      const product = catalog.get(slug);
      if (!product) throw new Error(`Unknown test product ${slug}`);
      return { itemId: slug, product, quantity };
    }),
  };
}
const run = (entries: Array<[string, number]>, inputVoltage = 230) => evaluateBuild(input(entries, inputVoltage));

const find = (ev: Evaluation, ruleId: string, severity?: "pass" | "warn" | "fail") =>
  ev.results.filter((r) => r.ruleId === ruleId && (!severity || r.severity === severity));
const failsOf = (ev: Evaluation) => ev.results.filter((r) => r.severity === "fail").map((r) => `${r.ruleId}: ${r.title}`);

// A known-good single-socket SP5 base used by many tests.
const SP5_BASE: Array<[string, number]> = [
  ["amd-epyc-9354", 1],
  ["supermicro-h13ssl-n", 1],
  ["samsung-m321r8ga0bb0-cqk", 12],
  ["samsung-pm9a3-1-92tb-m2", 1],
  ["supermicro-cse-846be1c-r1k23b", 1],
  ["arctic-freezer-4u-sp5", 1],
];

describe("featured builds", () => {
  for (const b of FEATURED_BUILDS) {
    it(`${b.id} evaluates without throwing and every product exists`, () => {
      const ev = run(b.items, b.inputVoltage);
      expect(ev.results.length).toBeGreaterThan(0);
      if (b.id === "demo-common-mistakes") {
        expect(ev.status).toBe("incompatible");
      } else {
        expect(failsOf(ev)).toEqual([]);
        expect(ev.missing).toEqual([]);
      }
    });
  }

  it("dual-socket AI node: 24 DIMMs give 12 channels per socket and GPUs spread across sockets", () => {
    const b = FEATURED_BUILDS.find((x) => x.id === "ai-2p-epyc")!;
    const ev = run(b.items, b.inputVoltage);
    expect(ev.memory?.perSocket).toBe(12);
    expect(ev.memory?.populatedChannelsPerSocket).toBe(12);
    const gpuCpus = ev.pcie.assignments.filter((a) => a.card.kind === "gpu").map((a) => a.slot.cpu);
    expect(new Set(gpuCpus)).toEqual(new Set([0, 1]));
    expect(ev.ai?.accelerators).toBe(2);
    expect(ev.notes.some((n) => n.title === "GPU memory is not pooled")).toBe(true);
  });

  it("the deliberately broken demo reports each class of mistake", () => {
    const b = FEATURED_BUILDS.find((x) => x.id === "demo-common-mistakes")!;
    const ev = run(b.items, b.inputVoltage);
    for (const rule of [
      "platform.cpu-count",
      "memory.type",
      "expansion.slots",
      "physical.cooler-clearance",
      "power.capacity",
      "storage.connectivity",
      "cooling.cooler-socket",
      "accelerators.form-factor",
    ]) {
      expect(find(ev, rule, "fail").length, rule).toBeGreaterThan(0);
    }
  });
});

describe("platform", () => {
  it("fails a socket mismatch", () => {
    const ev = run([["amd-epyc-9654", 1], ["asus-pro-ws-wrx90e-sage-se", 1]]);
    expect(find(ev, "platform.cpu-socket", "fail")).toHaveLength(1);
  });

  it("fails a same-socket CPU family the board does not support (Xeon E on W680)", () => {
    const ev = run([["intel-xeon-e-2488", 1], ["supermicro-x13sae-f", 1]]);
    expect(find(ev, "platform.cpu-socket", "fail")).toHaveLength(0);
    expect(find(ev, "platform.cpu-support", "fail")).toHaveLength(1);
  });

  it("fails P-series EPYC in a dual-socket configuration", () => {
    const ev = run([["amd-epyc-9654p", 2], ["gigabyte-mz73-lm0-rev3", 1]]);
    expect(find(ev, "platform.cpu-count", "fail").length).toBeGreaterThan(0);
  });

  it("fails mixed CPU models in a 2P board", () => {
    const ev = run([["amd-epyc-9654", 1], ["amd-epyc-9554", 1], ["gigabyte-mz73-lm0-rev3", 1]]);
    expect(find(ev, "platform.cpu-pairing", "fail")).toHaveLength(1);
  });

  it("warns when a 2P board has one CPU and disables CPU2-wired slots", () => {
    const ev = run([["amd-epyc-9654", 1], ["gigabyte-mz73-lm0-rev3", 1], ["nvidia-l40s", 3]]);
    expect(find(ev, "platform.cpu-count", "warn")).toHaveLength(1);
    // Two of four slots are wired to CPU2, so only two double-width cards fit.
    expect(ev.pcie.disabledSlots).toHaveLength(2);
    expect(ev.pcie.unplaced).toHaveLength(1);
    expect(find(ev, "expansion.slots", "fail")).toHaveLength(1);
  });

  it("warns that EPYC 9005 needs the right board revision / BIOS", () => {
    const ev = run([["amd-epyc-9555", 1], ["gigabyte-mz33-ar0", 1]]);
    expect(find(ev, "platform.cpu-support", "warn").length).toBeGreaterThan(0);
    expect(find(ev, "platform.cpu-support", "fail")).toHaveLength(0);
  });
});

describe("memory", () => {
  it("rejects DDR5 UDIMMs on an RDIMM-only SP5 platform", () => {
    const ev = run([["amd-epyc-9354", 1], ["supermicro-h13ssl-n", 1], ["kingston-ksm56e46bd8km-32ha", 12]]);
    const fails = find(ev, "memory.type", "fail");
    expect(fails.length).toBeGreaterThan(0);
    expect(fails[0].message).toMatch(/not interchangeable/);
  });

  it("rejects RDIMMs on a UDIMM-only AM5 board", () => {
    const ev = run([["amd-epyc-4464p", 1], ["supermicro-h13sae-mf", 1], ["samsung-m321r8ga0bb0-cqk", 2]]);
    expect(find(ev, "memory.type", "fail").length).toBeGreaterThan(0);
  });

  it("rejects DDR4 modules on a DDR5 board", () => {
    const ev = run([["amd-epyc-9354", 1], ["supermicro-h13ssl-n", 1], ["samsung-m393a4k40db3-cwe", 8]]);
    expect(find(ev, "memory.type", "fail").length).toBeGreaterThan(0);
  });

  it("rejects mixing RDIMM and LRDIMM", () => {
    const ev = run([
      ["amd-epyc-7443p", 1],
      ["supermicro-h12ssl-i", 1],
      ["samsung-m393a4k40db3-cwe", 4],
      ["samsung-m386aag40am3-cwe", 4],
    ]);
    expect(find(ev, "memory.mixing", "fail").length).toBeGreaterThan(0);
  });

  it("accepts ECC UDIMMs on AM5 and reports the CPU speed limit", () => {
    const ev = run([["amd-epyc-4464p", 1], ["supermicro-h13sae-mf", 1], ["kingston-ksm56e46bd8km-32ha", 2]]);
    expect(find(ev, "memory.type", "fail")).toHaveLength(0);
    expect(ev.memory?.effectiveSpeedMT).toBe(5200);
  });

  it("derates speed at two DIMMs per channel (MZ33-AR0, EPYC 9004)", () => {
    const one = run([["amd-epyc-9654", 1], ["gigabyte-mz33-ar0", 1], ["samsung-m321r8ga0bb0-cqk", 12]]);
    const two = run([["amd-epyc-9654", 1], ["gigabyte-mz33-ar0", 1], ["samsung-m321r8ga0bb0-cqk", 24]]);
    expect(one.memory?.dpc).toBe(1);
    expect(one.memory?.effectiveSpeedMT).toBe(4800);
    expect(two.memory?.dpc).toBe(2);
    expect(two.memory?.effectiveSpeedMT).toBe(3600);
    expect(find(two, "memory.speed").some((r) => r.severity === "warn")).toBe(true);
  });

  it("warns about partially populated channels and fails more DIMMs than slots", () => {
    const partial = run([["amd-epyc-9354", 1], ["supermicro-h13ssl-n", 1], ["samsung-m321r8ga0bb0-cqk", 6]]);
    expect(find(partial, "memory.population", "warn").length).toBeGreaterThan(0);
    const over = run([["amd-epyc-9354", 1], ["supermicro-h13ssl-n", 1], ["samsung-m321r8ga0bb0-cqk", 16]]);
    expect(find(over, "memory.population", "fail").length).toBeGreaterThan(0);
  });

  it("rejects MRDIMMs on EPYC", () => {
    const ev = run([["amd-epyc-9354", 1], ["supermicro-h13ssl-n", 1], ["micron-64gb-ddr5-8800-mrdimm", 12]]);
    expect(find(ev, "memory.type", "fail").length).toBeGreaterThan(0);
  });
});

describe("PCIe", () => {
  it("fails when there are more cards than slots", () => {
    const ev = run([["amd-epyc-4464p", 1], ["supermicro-h13sae-mf", 1], ["nvidia-l40s", 4]]);
    expect(ev.pcie.unplaced.length).toBeGreaterThan(0);
    expect(find(ev, "expansion.slots", "fail").length).toBeGreaterThan(0);
  });

  it("models x16 / x8+x8 lane sharing", () => {
    const ev = run([["amd-epyc-4464p", 1], ["supermicro-h13sae-mf", 1], ["nvidia-rtx-4000-ada", 1], ["intel-x710-da2", 1]]);
    const gpu = ev.pcie.assignments.find((a) => a.card.kind === "gpu")!;
    expect(gpu.slot.id).toBe("cpu-x16-a");
    expect(gpu.linkLanes).toBe(8);
    const warn = find(ev, "expansion.slots", "warn").find((r) => r.title === "Card runs at reduced link width");
    expect(warn?.message).toMatch(/shares its lanes/);
  });

  it("leaves small cards out before GPUs when slots run out", () => {
    // Two x16-physical slots and one x4 slot: an x8 HBA, an x8 NIC and an x16 GPU cannot all fit.
    const ev = run([
      ["amd-epyc-4464p", 1],
      ["supermicro-h13sae-mf", 1],
      ["nvidia-rtx-4000-ada", 1],
      ["intel-x710-da2", 1],
      ["broadcom-hba-9400-8i", 1],
    ]);
    expect(ev.pcie.unplaced).toHaveLength(1);
    expect(ev.pcie.unplaced[0].card.kind).not.toBe("gpu");
    expect(find(ev, "expansion.slots", "fail")).toHaveLength(1);
  });

  it("keeps the full x16 link when the shared slot is empty", () => {
    const ev = run([["amd-epyc-4464p", 1], ["supermicro-h13sae-mf", 1], ["nvidia-rtx-4000-ada", 1]]);
    expect(ev.pcie.assignments[0].linkLanes).toBe(16);
  });

  it("respects physical slot spacing when the board layout is documented", () => {
    // ROMED8-2T: seven x16 slots at consecutive positions; 3-slot cards cover two neighbours.
    const ev = run([["amd-epyc-7443p", 1], ["asrock-rack-romed8-2t", 1], ["nvidia-geforce-rtx-4090-fe", 3]]);
    expect(ev.pcie.layoutKnown).toBe(true);
    expect(ev.pcie.assignments).toHaveLength(3);
    // Cards in slots 1 and 4 each cover the next two positions; the last card overhangs the board edge.
    expect(ev.pcie.assignments.map((a) => a.slot.position)).toEqual([1, 4, 7]);
    expect(ev.pcie.assignments[0].covers).toEqual(["pcie2", "pcie3"]);
  });

  it("fails a full-height card in a low-profile chassis and accepts a low-profile card", () => {
    const fh = run([...SP5_BASE.filter(([s]) => !s.startsWith("supermicro-cse")), ["supermicro-cse-826be1c4-r1k23lpb", 1], ["nvidia-l40s", 1]]);
    expect(find(fh, "expansion.slots", "fail").some((r) => r.title === "Full-height card in low-profile chassis")).toBe(true);
    const lp = run([...SP5_BASE.filter(([s]) => !s.startsWith("supermicro-cse")), ["supermicro-cse-826be1c4-r1k23lpb", 1], ["nvidia-l4", 1]]);
    expect(find(lp, "expansion.slots", "fail")).toHaveLength(0);
  });

  it("checks bifurcation for passive M.2 carrier cards", () => {
    const unknown = run([["amd-epyc-9354", 1], ["supermicro-h13ssl-n", 1], ["asus-hyper-m2-x16-gen5", 1]]);
    expect(find(unknown, "expansion.bifurcation", "warn")).toHaveLength(1);
    const ok = run([["amd-threadripper-pro-7975wx", 1], ["asus-pro-ws-wrx90e-sage-se", 1], ["asus-hyper-m2-x16-gen5", 1]]);
    expect(find(ok, "expansion.bifurcation", "pass")).toHaveLength(1);
  });
});

describe("power", () => {
  it("derates redundant server PSUs at low-line input", () => {
    const entries: Array<[string, number]> = [
      ["amd-epyc-9355", 2],
      ["gigabyte-mz73-lm0-rev3", 1],
      ["kingston-ksm64r52bd4-64md", 24],
      ["nvidia-h100-nvl", 2],
      ["supermicro-sc747btq-r2k04b", 1],
      ["arctic-freezer-4u-sp5", 2],
    ];
    const high = run(entries, 230);
    const low = run(entries, 120);
    expect(high.power.capacity?.redundantW).toBe(2000);
    expect(low.power.capacity?.redundantW).toBe(1000);
    expect(find(high, "power.capacity", "fail")).toHaveLength(0);
    // 1750 W still fits 2× 1000 W, but no longer survives a module failure.
    expect(find(low, "power.capacity", "fail")).toHaveLength(0);
    expect(find(low, "power.capacity", "warn").some((r) => r.title === "Load exceeds redundant capacity")).toBe(true);
    expect(find(high, "power.capacity", "warn").some((r) => r.title === "Load exceeds redundant capacity")).toBe(false);
  });

  it("fails a PSU that does not support the input voltage", () => {
    const ev = run([["supermicro-sc747btq-r2k04b", 1], ["hpe-1600w-flex-slot-platinum", 2]], 120);
    expect(find(ev, "power.psu-fit", "fail").length).toBeGreaterThan(0);
  });

  it("fails redundant modules from another vendor's family", () => {
    const ev = run([["supermicro-cse-846be1c-r1k23b", 1], ["hpe-1600w-flex-slot-platinum", 2]], 230);
    expect(find(ev, "power.psu-fit", "fail").some((r) => /not interchangeable/.test(r.message))).toBe(true);
  });

  it("warns when redundant modules differ from the chassis' standard model", () => {
    const same = run([["supermicro-cse-846be1c-r1k23b", 1], ["supermicro-pws-1k23a-1r", 2]]);
    expect(find(same, "power.psu-fit", "warn")).toHaveLength(0);
    const other = run([["supermicro-cse-846be1c-r1k23b", 1], ["supermicro-pws-2k04a-1r", 2]]);
    expect(find(other, "power.psu-fit", "warn")).toHaveLength(1);
  });

  it("counts GPU power connectors on an ATX PSU and never substitutes EPS with PCIe", () => {
    // A100 PCIe uses a CPU/EPS 8-pin input; the SFX PSU's connectors are unknown, so use the HX1500i.
    const ev = run([
      ["amd-threadripper-pro-7975wx", 1],
      ["asus-pro-ws-wrx90e-sage-se", 1],
      ["nvidia-a100-80gb-pcie", 4],
      ["corsair-hx1500i-2023", 1],
    ]);
    const conn = find(ev, "power.connectors");
    expect(conn.length).toBeGreaterThan(0);
    expect(conn[0].severity).toBe("fail");
    expect(conn[0].message).toMatch(/EPS/);
  });
});

describe("storage", () => {
  it("fails SAS drives without a SAS controller and passes with an HBA", () => {
    const base: Array<[string, number]> = [...SP5_BASE.filter(([s]) => !s.startsWith("supermicro-cse")), ["supermicro-cse-835tqc-r1k03b", 1], ["seagate-exos-x20-20tb-sas", 4]];
    const without = run(base);
    expect(find(without, "storage.connectivity", "fail").some((r) => r.title === "SAS drives need a SAS controller")).toBe(true);
    const withHba = run([...base, ["broadcom-hba-9400-8i", 1]]);
    expect(find(withHba, "storage.connectivity", "fail")).toHaveLength(0);
  });

  it("fails an expander backplane without a SAS controller", () => {
    const ev = run([...SP5_BASE, ["samsung-pm893-3-84tb", 4]]);
    expect(find(ev, "storage.connectivity", "fail").some((r) => r.title === "SAS expander needs a SAS controller")).toBe(true);
  });

  it("fails more drives than the chassis has bays", () => {
    const ev = run([["supermicro-cse-813mf2tqc4-r407cb", 1], ["seagate-exos-x24-24tb-sata", 6]]);
    expect(find(ev, "storage.bays", "fail").length).toBeGreaterThan(0);
  });

  it("fails an M.2 22110 drive on a board with 2280-only sockets", () => {
    const ev = run([["amd-threadripper-pro-7975wx", 1], ["asus-pro-ws-wrx90e-sage-se", 1], ["samsung-pm9a3-1-92tb-m2", 1]]);
    expect(find(ev, "storage.m2", "fail").length).toBeGreaterThan(0);
  });

  it("warns about consumer SSDs", () => {
    const ev = run([...SP5_BASE, ["samsung-990-pro-2tb", 1]]);
    expect(find(ev, "storage.drive-class", "warn")).toHaveLength(1);
  });
});

describe("cooling and physical", () => {
  it("fails a cooler for the wrong socket", () => {
    const ev = run([["amd-epyc-9354", 1], ["noctua-nh-u12s-dx-4677", 1]]);
    expect(find(ev, "cooling.cooler-socket", "fail")).toHaveLength(1);
  });

  it("fails a cooler rated below the CPU TDP", () => {
    const ev = run([["amd-epyc-9654", 1], ["dynatron-j2", 1]]);
    expect(find(ev, "cooling.cooler-capacity", "fail")).toHaveLength(1);
  });

  it("fails a tower cooler in a 1U chassis", () => {
    const ev = run([["amd-epyc-9354", 1], ["arctic-freezer-4u-sp5", 1], ["supermicro-cse-813mf2tqc4-r407cb", 1]]);
    expect(find(ev, "physical.cooler-clearance", "fail").length).toBeGreaterThan(0);
  });

  it("checks GPU length against the chassis limit", () => {
    // 304 mm RTX 4090 FE vs the 312 mm limit of the SC846: fits.
    const fits = run([["nvidia-geforce-rtx-4090-fe", 1], ["supermicro-cse-846be1c-r1k23b", 1]]);
    expect(find(fits, "physical.gpu-clearance", "fail")).toHaveLength(0);
    expect(find(fits, "physical.gpu-clearance", "pass").length).toBeGreaterThan(0);
  });

  it("fails a standard motherboard in a blade enclosure", () => {
    const ev = run([["supermicro-h13ssl-n", 1], ["dell-poweredge-mx7000", 1]]);
    expect(find(ev, "physical.form-factor", "fail")).toHaveLength(1);
  });

  it("fails passive GPUs in a chassis without GPU airflow", () => {
    const ev = run([["supermicro-h13ssl-n", 1], ["amd-epyc-9354", 1], ["nvidia-h100-nvl", 1], ["fractal-design-define-7-xl", 1]]);
    expect(find(ev, "cooling.gpu-airflow", "fail")).toHaveLength(1);
  });
});

describe("accelerators", () => {
  it("fails SXM modules in a PCIe build", () => {
    const ev = run([["nvidia-h100-sxm5-80gb", 1]]);
    expect(find(ev, "accelerators.form-factor", "fail")).toHaveLength(1);
  });

  it("never pools VRAM: largest single GPU and total are reported separately", () => {
    const ev = run([...SP5_BASE, ["nvidia-l40s", 2]]);
    expect(ev.ai?.vramGB).toBe(96);
    expect(ev.ai?.largestVramGB).toBe(48);
    expect(ev.notes.find((n) => n.title === "GPU memory is not pooled")).toBeDefined();
  });

  it("warns about GeForce cards in servers", () => {
    const ev = run([...SP5_BASE, ["nvidia-geforce-rtx-4090-fe", 1]]);
    expect(find(ev, "accelerators.multi-gpu", "warn").some((r) => /GeForce/.test(r.title))).toBe(true);
  });
});

describe("candidate preview", () => {
  it("marks UDIMMs incompatible and RDIMMs compatible against an SP5 build", () => {
    const base = input([["amd-epyc-9354", 1], ["supermicro-h13ssl-n", 1]]);
    const verdicts = evaluateCandidates(base, [
      catalog.get("kingston-ksm56e46bd8km-32ha")!,
      catalog.get("samsung-m321r8ga0bb0-cqk")!,
    ]);
    expect(verdicts.get("kingston-ksm56e46bd8km-32ha")?.status).toBe("incompatible");
    expect(verdicts.get("samsung-m321r8ga0bb0-cqk")?.status).not.toBe("incompatible");
  });

  it("evaluates a swap, not an addition, in replace mode", () => {
    // All 12 slots of the H13SSL-N are full: adding any DIMM fails, swapping all 12 for another RDIMM does not.
    const base = input([["amd-epyc-9354", 1], ["supermicro-h13ssl-n", 1], ["samsung-m321r8ga0bb0-cqk", 12]]);
    const rdimm = catalog.get("micron-mtc20f2085s1rc48ba1")!;
    const udimm = catalog.get("kingston-ksm56e46bd8km-32ha")!;
    expect(evaluateCandidates(base, [rdimm]).get(rdimm.id)?.status).toBe("incompatible");
    const swap = evaluateCandidates(base, [rdimm, udimm], { replaceItemId: "samsung-m321r8ga0bb0-cqk" });
    expect(swap.get(rdimm.id)?.status).toBe("compatible");
    expect(swap.get(udimm.id)?.status).toBe("incompatible");
  });

  it("marks wrong-socket CPUs incompatible", () => {
    const base = input([["supermicro-h13ssl-n", 1]]);
    const verdicts = evaluateCandidates(base, [catalog.get("amd-epyc-7763")!, catalog.get("amd-epyc-9654")!]);
    expect(verdicts.get("amd-epyc-7763")?.status).toBe("incompatible");
    expect(verdicts.get("amd-epyc-9654")?.status).not.toBe("incompatible");
  });
});
