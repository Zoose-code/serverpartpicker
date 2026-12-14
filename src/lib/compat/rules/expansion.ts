import { defineRule } from "../rule";
import { plural } from "../context";

export const pcieSlotsRule = defineRule({
  id: "expansion.slots",
  group: "expansion",
  title: "PCIe slot allocation",
  description:
    "Assigns every GPU, NIC, controller and add-in card to a physical slot. Checks connector width, slots disabled by an empty CPU socket, slots physically covered by multi-slot cards (when the board layout is documented), chassis expansion openings, low-profile-only chassis, and links that train narrower or slower than the card supports.",
  run(ctx, out) {
    const alloc = ctx.pcie;
    const totalCards = alloc.assignments.length + alloc.unplaced.length;
    if (totalCards === 0) return;
    if (!alloc.boardPresent) return; // nothing to allocate against yet
    for (const u of alloc.unplaced) {
      out.fail(
        "No PCIe slot available",
        `${u.card.label} (x${u.card.lanes} PCIe ${u.card.gen}.0, ${plural(u.card.thickness, "slot")} wide) cannot be placed: ${u.reason}.`,
        [u.card.itemId],
        alloc.disabledSlots.length ? alloc.disabledSlots.map((d) => `${d.slot.label}: ${d.reason}`) : undefined,
      );
    }
    for (const a of alloc.assignments) {
      if (a.card.powerOnly) continue;
      if (a.linkLanes < a.card.lanes) {
        const lender = a.linkLanes < a.slot.lanes
          ? alloc.assignments.find((o) => o.slot.sharedWith === a.slot.id)
          : undefined;
        const why = lender
          ? `which drops from x${a.slot.lanes} to x${a.slot.lanes - lender.slot.lanes} because ${lender.slot.label} (holding ${lender.card.label}) shares its lanes`
          : `which is wired x${a.slot.lanes}`;
        out.warn(
          "Card runs at reduced link width",
          `${a.card.label} is an x${a.card.lanes} card placed in ${a.slot.label}, ${why}. The link trains at x${a.linkLanes} (≈${a.bandwidthGBs} GB/s per direction instead of ≈${Math.round(a.bandwidthGBs * (a.card.lanes / a.linkLanes))} GB/s).`,
          [a.card.itemId, ...(lender ? [lender.card.itemId] : [])],
        );
      }
    }
    const chassis = ctx.chassis?.product.specs;
    if (chassis && chassis.slotHeight === "low-profile") {
      for (const a of alloc.assignments) {
        const lpOk = a.card.lowProfileBracket || !a.card.fullHeight;
        if (!lpOk) {
          out.fail(
            "Full-height card in low-profile chassis",
            `${a.card.label} is a full-height card, but ${ctx.chassis!.product.name} only has low-profile expansion openings.`,
            [a.card.itemId, ctx.chassis!.itemId],
          );
        }
      }
    }
    const chassisItem = ctx.chassis;
    if (chassisItem && !chassisItem.product.specs.bladeOnly) {
      const openings = chassisItem.product.specs.expansionSlots;
      const all = [...alloc.assignments.map((a) => a.card), ...alloc.unplaced.map((u) => u.card)];
      const tooThick = all.filter((c) => c.thickness > openings);
      for (const c of tooThick) {
        out.fail(
          "Card wider than the chassis' expansion openings",
          `${c.label} occupies ${plural(c.thickness, "expansion slot")}, but ${chassisItem.product.name} has ${plural(openings, "rear expansion opening")}.`,
          [c.itemId, chassisItem.itemId],
        );
      }
      const needed = all.reduce((n, c) => n + c.thickness, 0);
      if (!tooThick.length && needed > openings) {
        out.fail(
          "Not enough expansion openings",
          `The add-in cards need ${needed} rear expansion openings (multi-slot cards count once per slot they occupy), but ${chassisItem.product.name} has ${openings}.`,
          [...new Set(all.map((c) => c.itemId)), chassisItem.itemId],
          all.map((c) => `${c.label}: ${plural(c.thickness, "slot")}`),
        );
      }
    }
    const thick = alloc.assignments.filter((a) => a.card.thickness > 1);
    if (!alloc.layoutKnown && thick.length > 0 && alloc.assignments.length > 1) {
      out.warn(
        "Slot spacing not verified",
        `The physical slot positions of ${ctx.board!.product.name} are not in our database, so we could not confirm that ${plural(thick.length, "multi-slot card")} do not cover neighbouring slots. Check the board manual's slot layout.`,
        thick.map((t) => t.card.itemId),
      );
    }
    if (alloc.unplaced.length === 0) {
      const covered = alloc.assignments.filter((a) => a.covers.length);
      out.pass(
        "All cards placed",
        `${plural(alloc.assignments.length, "card")} placed using ${alloc.lanesUsed} of ${alloc.lanesAvailable} slot lanes.`,
        alloc.assignments.map((a) => a.card.itemId),
        [
          ...alloc.assignments.map((a) => `${a.slot.label} ← ${a.card.label} (x${a.linkLanes} Gen${a.linkGen}${a.slot.cpu !== null ? `, CPU${a.slot.cpu + 1}` : ", chipset"})`),
          ...covered.map((a) => `${a.card.label} covers ${a.covers.join(", ")}`),
        ],
      );
    }
  },
});

export const laneBudgetRule = defineRule({
  id: "expansion.lane-budget",
  group: "expansion",
  title: "CPU lane budget",
  description:
    "Sums the PCIe lanes the board routes to CPU-attached slots, M.2 sockets and NVMe connectors and compares them with the lanes the installed CPU(s) provide. When the board's wiring exceeds what the CPU offers, some slots are disabled or run narrower.",
  run(ctx, out) {
    const board = ctx.board;
    const cpu = ctx.cpu;
    if (!board || !cpu || ctx.cpuCount === 0) return;
    const b = board.product.specs;
    const c = cpu.product.specs;
    const sockets = ctx.populatedSockets;
    const wired =
      b.pcieSlots.filter((s) => s.cpu !== null && s.cpu < sockets && !s.sharedWith).reduce((n, s) => n + s.lanes, 0) +
      b.m2Slots.filter((s) => s.cpu !== null && s.cpu < sockets).reduce((n, s) => n + s.lanes, 0) +
      b.nvmeConnectors.filter((s) => s.cpu !== null && s.cpu < sockets).reduce((n, s) => n + s.lanesEach * s.count, 0);
    const cpuLanes =
      sockets >= 2 && c.pcie.lanes2P
        ? c.pcie.lanes2P
        : (c.pcie.lanes + (c.pcie.secondaryLanes ?? 0)) * sockets;
    if (wired > cpuLanes) {
      out.warn(
        "Board wiring exceeds CPU lanes",
        `${board.product.name} routes ${wired} lanes to CPU-attached slots, M.2 and NVMe connectors, but ${sockets > 1 ? `${sockets}× ` : ""}${cpu.product.name} provide${sockets > 1 ? "" : "s"} ${cpuLanes}. Some slots will be disabled or run at reduced width with this CPU — check the board's lane-sharing table.`,
        [board.itemId, cpu.itemId],
      );
    } else {
      out.pass("Lane budget", `Board routes ${wired} CPU lanes; ${sockets > 1 ? `${sockets} CPUs provide` : "the CPU provides"} ${cpuLanes}${c.pcie.note ? ` (${c.pcie.note})` : ""}.`, [board.itemId, cpu.itemId]);
    }
  },
});

export const bifurcationRule = defineRule({
  id: "expansion.bifurcation",
  group: "expansion",
  title: "PCIe bifurcation",
  description:
    "Passive multi-M.2 adapters (e.g. 4× M.2 on an x16 card) require the slot to be split into x4x4x4x4 by the BIOS. Fails when the board does not support bifurcation and warns when support is not documented.",
  run(ctx, out) {
    const adapters = ctx.of("accessory").filter((a) => a.product.specs.requiresBifurcation);
    if (!adapters.length) return;
    const board = ctx.board;
    if (!board) return;
    const ids = [...adapters.map((a) => a.itemId), board.itemId];
    const bif = board.product.specs.bifurcation;
    if (bif === false) {
      out.fail("Bifurcation not supported", `${adapters.map((a) => a.product.name).join(", ")} require PCIe bifurcation, which ${board.product.name} does not support. Only the first M.2 drive on the adapter would be detected.`, ids);
    } else if (bif === null) {
      out.warn("Bifurcation support unknown", `${board.product.name}'s bifurcation support is not documented in our data. Confirm the target slot can be set to x4x4x4x4 in BIOS.`, ids);
    } else {
      out.pass("Bifurcation supported", `${board.product.name} supports slot bifurcation; set the adapter's slot to x4x4x4x4 in BIOS.`, ids);
    }
  },
});

export const expansionRules = [pcieSlotsRule, laneBudgetRule, bifurcationRule];
