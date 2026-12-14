import { defineRule } from "../rule";
import { plural } from "../context";
import type { Item } from "../types";

type Drive = Item<"storage">;

const isM2 = (d: Drive) => d.product.specs.formFactor.startsWith("M.2");
const isEdsff = (d: Drive) => d.product.specs.formFactor === "E1.S" || d.product.specs.formFactor === "E3.S";
const isBayNvme = (d: Drive) => d.product.specs.interface === "NVMe" && (d.product.specs.formFactor === '2.5"' || isEdsff(d));
const m2Length = (d: Drive) => Number(d.product.specs.formFactor.replace("M.2 ", ""));
const sum = (ds: Drive[]) => ds.reduce((n, d) => n + d.quantity, 0);

export const driveBaysRule = defineRule({
  id: "storage.bays",
  group: "storage",
  title: "Drive bays",
  description:
    "Places 3.5\", 2.5\" and EDSFF drives into the chassis bays. U.2/U.3 NVMe drives need NVMe-capable bays (an NVMe backplane); 2.5\" SATA/SAS drives may use 3.5\" bays whose trays accept 2.5\" drives; EDSFF drives need EDSFF bays.",
  run(ctx, out) {
    const chassis = ctx.chassis;
    const drives = ctx.of("storage").filter((d) => !isM2(d) && d.product.specs.formFactor !== "AIC");
    if (!chassis || !drives.length || chassis.product.specs.bladeOnly) return;
    const c = chassis.product.specs;
    const ids = [...drives.map((d) => d.itemId), chassis.itemId];
    const bays = (ff: string, iface?: string) =>
      c.bays.filter((b) => b.formFactor === ff && (!iface || b.interfaces.includes(iface as never))).reduce((n, b) => n + b.count, 0);

    let ok = true;
    // EDSFF
    for (const ff of ["E1.S", "E3.S"] as const) {
      const need = sum(drives.filter((d) => d.product.specs.formFactor === ff));
      if (need && bays(ff) < need) {
        ok = false;
        out.fail(`No ${ff} bays`, `${plural(need, `${ff} drive`)} selected, but ${chassis.product.name} has ${bays(ff)} ${ff} bays. EDSFF drives need an EDSFF backplane.`, ids);
      }
    }
    // NVMe 2.5" drives need NVMe-capable bays: 2.5" NVMe bays first, then hybrid 3.5" NVMe bays.
    const need35 = sum(drives.filter((d) => d.product.specs.formFactor === '3.5"'));
    const have35 = bays('3.5"');
    const have25 = bays('2.5"');
    const nvme25 = sum(drives.filter((d) => d.product.specs.formFactor === '2.5"' && d.product.specs.interface === "NVMe"));
    const backplaneLimit = c.backplane && c.backplane.nvmeBays > 0 ? c.backplane.nvmeBays : Infinity;
    const nvmeCap25 = Math.min(bays('2.5"', "NVMe"), backplaneLimit);
    const nvmeCap35 = Math.min(bays('3.5"', "NVMe"), Math.max(0, backplaneLimit - nvmeCap25));
    const nvmeIn25 = Math.min(nvme25, nvmeCap25);
    const nvmeIn35 = Math.min(nvme25 - nvmeIn25, nvmeCap35);
    if (nvme25 > nvmeIn25 + nvmeIn35) {
      ok = false;
      const cap = nvmeCap25 + nvmeCap35;
      out.fail(
        "No NVMe-capable bays",
        `${plural(nvme25, "U.2/U.3 NVMe drive")} selected, but ${chassis.product.name} has ${cap === 0 ? "no" : `only ${cap}`} NVMe-capable bays. NVMe drives need a backplane wired for PCIe (SFF-8639); SAS/SATA-only backplanes cannot carry NVMe.`,
        ids,
      );
    }
    // 3.5" drives (sharing 3.5" bays with any hybrid-bay NVMe drives).
    if (need35 + nvmeIn35 > have35) {
      ok = false;
      out.fail("Not enough 3.5\" bays", `${plural(need35, "3.5\" drive")} selected${nvmeIn35 ? ` (plus ${nvmeIn35} NVMe drives in hybrid 3.5" bays)` : ""}; ${chassis.product.name} has ${have35} 3.5" bays.`, ids);
    }
    // 2.5" SATA/SAS: free 2.5" bays first, then spare 3.5" bays whose trays accept 2.5" drives.
    const sas25 = sum(drives.filter((d) => d.product.specs.formFactor === '2.5"' && d.product.specs.interface !== "NVMe"));
    const free25 = Math.max(0, have25 - nvmeIn25);
    const spare35 = Math.max(0, have35 - need35 - nvmeIn35);
    const adapters35 = c.bays.filter((b) => b.formFactor === '3.5"' && b.accepts25).reduce((n, b) => n + b.count, 0);
    const usable35 = Math.min(spare35, adapters35);
    const in35 = Math.max(0, sas25 - free25);
    if (in35 > usable35) {
      ok = false;
      out.fail("Not enough 2.5\" bays", `${plural(sas25, "2.5\" SATA/SAS drive")} selected; ${chassis.product.name} has ${free25} free 2.5" bays and ${usable35} spare 3.5" bays that accept 2.5" drives.`, ids);
    } else if (in35 > 0) {
      out.pass("2.5\" drives in 3.5\" bays", `${plural(in35, "2.5\" drive")} will mount in 3.5" hot-swap trays (2.5" mounting holes). No adapter is needed for most server trays.`, ids);
    }
    if (ok) {
      const used = need35 + nvme25 + sas25 + sum(drives.filter(isEdsff));
      const total = c.bays.filter((b) => b.formFactor !== '5.25"').reduce((n, b) => n + b.count, 0);
      out.pass("Drives fit bays", `${plural(used, "drive")} placed in ${chassis.product.name} (${total} drive bays total).`, ids);
    }
  },
});

export const m2Rule = defineRule({
  id: "storage.m2",
  group: "storage",
  title: "M.2 slots",
  description:
    "Assigns M.2 drives to motherboard M.2 sockets (or M.2 adapter cards), checking count, supported module lengths (2280 vs 22110) and interface (NVMe vs SATA M.2). M.2 sockets wired to an empty CPU socket are unusable.",
  run(ctx, out) {
    const drives = ctx.of("storage").filter(isM2);
    const board = ctx.board;
    if (!drives.length || !board) return;
    const sockets = ctx.populatedSockets;
    const slots = board.product.specs.m2Slots
      .filter((s) => s.cpu === null || s.cpu < sockets)
      .map((s) => ({ label: `M.2 ${s.id}`, lengths: s.lengths, interfaces: s.interfaces as string[], used: false }));
    for (const a of ctx.of("accessory").filter((x) => (x.product.specs.m2Slots ?? 0) > 0)) {
      for (let q = 0; q < a.quantity; q++)
        for (let i = 0; i < (a.product.specs.m2Slots ?? 0); i++)
          slots.push({ label: `${a.product.name} slot ${i + 1}`, lengths: [2242, 2260, 2280, 22110], interfaces: ["NVMe"], used: false });
    }
    const units = drives.flatMap((d) => Array.from({ length: d.quantity }, () => d)).sort((a, b) => m2Length(b) - m2Length(a));
    const failures: string[] = [];
    for (const d of units) {
      const slot = slots.find((s) => !s.used && s.lengths.includes(m2Length(d)) && s.interfaces.includes(d.product.specs.interface));
      if (slot) slot.used = true;
      else {
        const lengthOk = slots.some((s) => s.lengths.includes(m2Length(d)));
        failures.push(
          `${d.product.name} (M.2 ${m2Length(d)}, ${d.product.specs.interface}): ${!lengthOk ? `no M.2 socket supports ${m2Length(d)} length` : "no free M.2 socket with a matching length and interface"}`,
        );
      }
    }
    const ids = [...drives.map((d) => d.itemId), board.itemId];
    if (failures.length) out.fail("M.2 drives cannot all be installed", `${plural(units.length, "M.2 drive")} selected, ${slots.length} M.2 sockets available.`, ids, failures);
    else out.pass("M.2 drives fit", `${plural(units.length, "M.2 drive")} installed in ${slots.length} available M.2 sockets.`, ids);
  },
});

export const storageConnectivityRule = defineRule({
  id: "storage.connectivity",
  group: "storage",
  title: "Drive controllers and connections",
  description:
    "Verifies every SATA, SAS and NVMe drive has a host connection: SAS drives need a SAS controller (SATA ports cannot run SAS drives), SAS expander backplanes need a SAS HBA/RAID controller, NVMe bay drives need x4 links from MCIO/SlimSAS/OCuLink connectors or a tri-mode controller (which requires U.3 drives), and SATA drives need SATA or SAS ports.",
  run(ctx, out) {
    const board = ctx.board;
    const drives = ctx.of("storage").filter((d) => !isM2(d) && d.product.specs.formFactor !== "AIC");
    if (!board || !drives.length) return;
    const b = board.product.specs;
    const sockets = ctx.populatedSockets;
    const ids = [...drives.map((d) => d.itemId), board.itemId];
    const controllers = ctx.of("accessory").filter((a) => a.product.specs.kind === "HBA" || a.product.specs.kind === "RAID controller");
    const expanders = ctx.of("accessory").filter((a) => a.product.specs.kind === "SAS expander");
    const ctrlIds = [...controllers, ...expanders].map((c) => c.itemId);

    const sataDrives = sum(drives.filter((d) => d.product.specs.interface === "SATA"));
    const sasDrives = sum(drives.filter((d) => d.product.specs.interface === "SAS"));
    const nvmeDrives = drives.filter(isBayNvme);
    const nvmeCount = sum(nvmeDrives);
    const sasPortsCtrl = controllers.reduce((n, c) => n + (c.product.specs.internalPorts ?? 0) * c.quantity, 0);
    const sasCapable = b.sasPorts > 0 || controllers.some((c) => c.product.specs.protocols.includes("SAS"));
    const expanderBackplane = ctx.chassis?.product.specs.backplane?.type === "expander";
    let ok = true;

    // SAS expander backplane / add-in expander require a SAS initiator.
    if ((expanderBackplane && sataDrives + sasDrives > 0) || expanders.length) {
      if (!sasCapable) {
        ok = false;
        out.fail(
          "SAS expander needs a SAS controller",
          `${expanderBackplane ? `${ctx.chassis!.product.name} uses a SAS expander backplane` : `${expanders.map((e) => e.product.name).join(", ")} is a SAS expander`}. Expanders must be driven by a SAS HBA or RAID controller (via SFF-8643/8654 cables); motherboard SATA ports cannot connect through a SAS expander. Add an HBA or RAID controller.`,
          [...ids, ...ctrlIds, ...(ctx.chassis ? [ctx.chassis.itemId] : [])],
        );
      } else {
        out.pass("Expander connected", `SAS/SATA drives connect through the expander to ${controllers[0]?.product.name ?? "the onboard SAS controller"}.`, [...ids, ...ctrlIds]);
      }
    } else {
      if (sasDrives > 0 && !sasCapable) {
        ok = false;
        out.fail(
          "SAS drives need a SAS controller",
          `${plural(sasDrives, "SAS drive")} selected, but ${board.product.name} only has SATA ports. SATA drives work on SAS controllers, but SAS drives cannot run on SATA controllers. Add an HBA or RAID controller.`,
          ids,
        );
      }
      // Ports available for SATA/SAS without an expander.
      const hybridSata = b.nvmeConnectors.filter((c) => c.cpu === null || c.cpu < sockets).reduce((n, c) => n + c.sataPortsEach * c.count, 0);
      const sasCap = b.sasPorts + sasPortsCtrl;
      const totalPorts = b.sataPorts + sasCap + hybridSata;
      if (sataDrives + sasDrives > totalPorts) {
        ok = false;
        out.fail(
          "Not enough SATA/SAS ports",
          `${sataDrives + sasDrives} SATA/SAS drives selected; available ports: ${b.sataPorts} SATA on the board${hybridSata ? `, up to ${hybridSata} via hybrid MCIO/SlimSAS breakout` : ""}${sasCap ? `, ${sasCap} SAS/SATA on controllers` : ""}. Add an HBA or use an expander backplane.`,
          [...ids, ...ctrlIds],
        );
      } else if (sasDrives > sasCap && sasCapable) {
        ok = false;
        out.fail("Not enough SAS ports", `${sasDrives} SAS drives but only ${sasCap} SAS-capable ports.`, [...ids, ...ctrlIds]);
      } else if (ok && sataDrives + sasDrives > b.sataPorts + sasCap) {
        out.note("SATA via hybrid connectors", `${plural(sataDrives + sasDrives - b.sataPorts - sasCap, "SATA drive")} must connect through the board's hybrid MCIO/SlimSAS connectors in SATA mode, using SATA breakout cables. Those connectors are then unavailable for NVMe drives.`, ids);
      }
    }

    // NVMe bay drives.
    if (nvmeCount > 0) {
      const boardLinks = b.nvmeConnectors.filter((c) => c.cpu === null || c.cpu < sockets).reduce((n, c) => n + Math.floor(c.lanesEach / 4) * c.count, 0);
      const triMode = controllers.filter((c) => (c.product.specs.maxNvmeDrives ?? 0) > 0);
      const triLinks = triMode.reduce((n, c) => n + (c.product.specs.maxNvmeDrives ?? 0) * c.quantity, 0);
      const u2Only = sum(nvmeDrives.filter((d) => d.product.specs.connector === "U.2"));
      if (nvmeCount > boardLinks + triLinks) {
        ok = false;
        out.fail(
          "Not enough NVMe connections",
          `${plural(nvmeCount, "NVMe drive")} need ${nvmeCount} x4 links; ${board.product.name} provides ${boardLinks} through its MCIO/SlimSAS/OCuLink connectors${triLinks ? ` and tri-mode controllers add ${triLinks}` : ""}. Add an NVMe switch/retimer card or a tri-mode controller, or reduce the drive count.`,
          [...ids, ...ctrlIds],
        );
      } else if (nvmeCount > boardLinks) {
        if (u2Only > 0) {
          out.warn(
            "U.2 drives on a tri-mode controller",
            `${nvmeCount - boardLinks} NVMe drive(s) must connect through ${triMode.map((t) => t.product.name).join(", ")}. Tri-mode controllers attach NVMe via U.3 (SFF-TA-1001) backplanes, which do not support U.2-only drives — use U.3 drives for those bays.`,
            [...ids, ...ctrlIds],
          );
        } else {
          out.pass("NVMe via tri-mode controller", `${nvmeCount - boardLinks} U.3 drive(s) connect through the tri-mode controller; ${Math.min(nvmeCount, boardLinks)} use onboard connectors.`, [...ids, ...ctrlIds]);
        }
      } else {
        out.pass(
          "NVMe connections",
          `${plural(nvmeCount, "NVMe drive")} connect directly to CPU lanes via ${boardLinks} onboard x4 links (MCIO/SlimSAS/OCuLink). Board-to-backplane cables are required and are usually sold separately.`,
          ids,
        );
      }
    }
    if (ok && sataDrives + sasDrives > 0 && !expanderBackplane && !expanders.length) {
      out.pass("SATA/SAS connections", `${sataDrives + sasDrives} SATA/SAS drives have ports available${sasDrives ? " (SAS on a SAS controller)" : ""}.`, ids);
    }
  },
});

export const driveClassRule = defineRule({
  id: "storage.drive-class",
  group: "storage",
  title: "Drive suitability",
  description:
    "Flags consumer SSDs without power-loss protection in server builds (risk of data loss on power failure, lower sustained write endurance), and mixed HDD/SSD within a single SAS/SATA array is left to the user.",
  run(ctx, out) {
    for (const d of ctx.of("storage")) {
      const s = d.product.specs;
      if (s.kind === "SSD" && s.segment === "consumer") {
        out.warn(
          "Consumer SSD",
          `${d.product.name} is a client SSD${s.plp === false ? " without power-loss protection" : ""}. It is fine for a homelab boot or cache drive, but for write-heavy server workloads prefer an enterprise SSD with PLP and a published DWPD rating.`,
          [d.itemId],
        );
      }
    }
  },
});

export const storageRules = [driveBaysRule, m2Rule, storageConnectivityRule, driveClassRule];
