import { PCIE_GBPS_PER_LANE } from "@/lib/domain/enums";
import type { PcieSlot } from "@/lib/domain/specs";
import type { BuildContext } from "./context";
import type { CardDemand, PcieAllocation, SlotAssignment } from "./types";

/**
 * PCIe slot allocation.
 *
 * Every expansion card in the build is assigned to a motherboard slot using a
 * bounded depth-first search that:
 *  1. maximises the number of cards placed,
 *  2. then minimises a penalty for narrowed links (x16 card in an x8 slot),
 *     generation downgrades, wasting x16 slots on small cards, GPUs on
 *     chipset-attached slots, and GPUs unevenly spread across CPU sockets.
 *
 * Physical constraints:
 *  - the slot's physical connector must be at least as wide as the card edge;
 *  - slots wired to an absent CPU are unusable;
 *  - slots that share lanes (x16 or x8/x8) narrow each other when both are used;
 *  - when the board's slot positions are documented, a card N slots thick
 *    covers the next N-1 positions (positions count away from the CPU, which
 *    is the direction a GPU cooler extends in ATX/SSI layouts), and must not
 *    overhang the chassis' rear expansion openings.
 */

const EDGE: Record<number, 1 | 4 | 8 | 16> = { 1: 1, 2: 4, 4: 4, 8: 8, 16: 16 };

export function linkBandwidthGBs(gen: number, lanes: number): number {
  return Math.round((PCIE_GBPS_PER_LANE[gen] ?? 0) * lanes * 10) / 10;
}

export function buildCardDemands(ctx: BuildContext): CardDemand[] {
  const cards: CardDemand[] = [];
  const add = (itemId: string, name: string, qty: number, base: Omit<CardDemand, "key" | "itemId" | "label">) => {
    for (let n = 0; n < qty; n++) {
      cards.push({ ...base, key: `${itemId}#${n}`, itemId, label: qty > 1 ? `${name} #${n + 1}` : name });
    }
  };

  for (const g of ctx.of("gpu")) {
    const s = g.product.specs;
    if (s.formFactor !== "PCIe") continue; // SXM/OAM handled by the accelerator rule
    add(g.itemId, g.product.name, g.quantity, {
      kind: "gpu",
      physical: EDGE[s.pcieLanes],
      lanes: s.pcieLanes,
      gen: s.pcieGen,
      thickness: Math.max(1, Math.ceil(s.slotWidth - 0.01)),
      fullHeight: s.fullHeight,
      lowProfileBracket: s.lowProfileBracket,
      powerOnly: false,
    });
  }
  for (const n of ctx.of("network")) {
    const s = n.product.specs;
    add(n.itemId, n.product.name, n.quantity, {
      kind: "nic",
      physical: EDGE[s.pcieLanes],
      lanes: s.pcieLanes,
      gen: s.pcieGen,
      thickness: 1,
      fullHeight: true,
      lowProfileBracket: s.lowProfileBracket,
      powerOnly: false,
    });
  }
  for (const d of ctx.of("storage")) {
    const s = d.product.specs;
    if (s.formFactor !== "AIC" || !s.pcieLanes || !s.pcieGen) continue;
    add(d.itemId, d.product.name, d.quantity, {
      kind: "storage",
      physical: EDGE[s.pcieLanes],
      lanes: s.pcieLanes,
      gen: s.pcieGen,
      thickness: 1,
      fullHeight: true,
      lowProfileBracket: false,
      powerOnly: false,
    });
  }
  for (const a of ctx.of("accessory")) {
    const s = a.product.specs;
    if (!s.requiresSlot) continue;
    const lanes = s.pcieLanes ?? 8;
    add(a.itemId, a.product.name, a.quantity, {
      kind: "accessory",
      physical: lanes === 0 ? 4 : EDGE[lanes] ?? 8,
      lanes,
      gen: s.pcieGen ?? 3,
      thickness: 1,
      fullHeight: true,
      lowProfileBracket: s.lowProfileBracket,
      powerOnly: lanes === 0,
    });
  }
  return cards;
}

export function allocatePcie(ctx: BuildContext): PcieAllocation {
  const cards = buildCardDemands(ctx);
  const board = ctx.board?.product.specs;
  if (!board) {
    return {
      boardPresent: false,
      assignments: [],
      unplaced: cards.map((card) => ({ card, reason: "No motherboard selected" })),
      disabledSlots: [],
      freeSlots: [],
      layoutKnown: false,
      lanesUsed: 0,
      lanesAvailable: 0,
      perCpu: [],
    };
  }

  const sockets = ctx.populatedSockets;
  const usable = board.pcieSlots.filter((s) => s.cpu === null || s.cpu < sockets);
  const disabledSlots = board.pcieSlots
    .filter((s) => !usable.includes(s))
    .map((slot) => ({ slot, reason: `Wired to CPU${(slot.cpu ?? 0) + 1}, which is not installed` }));
  const layoutKnown = board.slotLayoutKnown && usable.every((s) => s.position !== null);
  const chassisSlots = ctx.chassis && !ctx.chassis.product.specs.bladeOnly ? ctx.chassis.product.specs.expansionSlots : null;
  const slotsByPos = [...usable].sort((a, b) => (a.position ?? 99) - (b.position ?? 99));

  const order = [...cards].sort(
    (a, b) => b.thickness - a.thickness || b.physical - a.physical || b.lanes - a.lanes || a.key.localeCompare(b.key),
  );

  const used = new Map<string, string>(); // slotId -> card key
  const covered = new Map<string, string>(); // slotId -> card key covering it
  const current = new Map<string, PcieSlot>();
  let best = { placed: -1, penalty: Infinity, assign: new Map<string, PcieSlot>() };
  let steps = 0;
  const STEP_LIMIT = 250_000;

  const spanSlots = (slot: PcieSlot, thickness: number): PcieSlot[] => {
    if (!layoutKnown || thickness <= 1 || slot.position === null) return [];
    const end = slot.position + thickness - 1;
    return usable.filter((s) => s.id !== slot.id && s.position !== null && s.position > slot.position! && s.position <= end);
  };

  const fits = (card: CardDemand, slot: PcieSlot): boolean => {
    if (used.has(slot.id) || covered.has(slot.id)) return false;
    if (slot.physical < card.physical) return false;
    if (layoutKnown && slot.position !== null) {
      const end = slot.position + card.thickness - 1;
      if (chassisSlots !== null && end > chassisSlots) return false;
      for (const s of spanSlots(slot, card.thickness)) if (used.has(s.id)) return false;
    }
    return true;
  };

  /**
   * Electrical lanes a slot provides given the current occupancy: a slot that
   * lends lanes to a populated partner (x16 → x8/x8) loses the partner's lanes.
   */
  const effectiveLanes = (slot: PcieSlot, occupied: (id: string) => boolean): number => {
    let lanes: number = slot.lanes;
    for (const other of usable) {
      if (other.sharedWith === slot.id && occupied(other.id)) lanes -= other.lanes;
    }
    return Math.max(lanes, 1);
  };

  const cardPenalty = (card: CardDemand, slot: PcieSlot, lanes: number): number => {
    let p = 0;
    if (!card.powerOnly) {
      if (lanes < card.lanes) p += (card.lanes - lanes) * 4;
      if (slot.gen < card.gen) p += (card.gen - slot.gen) * 2;
    }
    if (slot.physical > card.physical) p += (slot.physical - card.physical) / 8;
    // Prefer leaving wide electrical links free for cards that need them.
    if (!card.powerOnly && lanes > card.lanes) p += (lanes - card.lanes) / 16;
    if (slot.cpu === null && card.kind === "gpu") p += 3;
    return p;
  };

  const gpuBalancePenalty = (): number => {
    if (sockets < 2) return 0;
    const perCpu = [0, 0];
    for (const [key, slot] of current) {
      const card = cards.find((c) => c.key === key);
      if (card?.kind === "gpu" && slot.cpu !== null) perCpu[slot.cpu]++;
    }
    return Math.abs(perCpu[0] - perCpu[1]) * 0.5;
  };

  /** Penalty of the partial assignment. Adding cards never lowers it, so it bounds the search. */
  const totalPenalty = (): number => {
    let p = 0;
    for (const [key, slot] of current) {
      const card = cards.find((c) => c.key === key)!;
      p += cardPenalty(card, slot, effectiveLanes(slot, (id) => used.has(id)));
    }
    return p;
  };

  const dfs = (i: number, placed: number) => {
    if (++steps > STEP_LIMIT) return;
    const remaining = order.length - i;
    if (placed + remaining < best.placed) return;
    const penalty = totalPenalty();
    if (remaining === 0) {
      // When not every card fits, prefer leaving out small cards rather than GPUs.
      let unplacedPenalty = 0;
      for (const c of order) {
        if (!current.has(c.key)) unplacedPenalty += 10 + c.lanes * 4 + (c.kind === "gpu" ? 64 : 0);
      }
      const total = penalty + gpuBalancePenalty() + unplacedPenalty;
      if (placed > best.placed || (placed === best.placed && total < best.penalty)) {
        best = { placed, penalty: total, assign: new Map(current) };
      }
      return;
    }
    if (placed + remaining === best.placed && penalty >= best.penalty) return;

    const card = order[i];
    for (const slot of slotsByPos) {
      if (!fits(card, slot)) continue;
      used.set(slot.id, card.key);
      const span = spanSlots(slot, card.thickness);
      for (const s of span) covered.set(s.id, card.key);
      current.set(card.key, slot);
      dfs(i + 1, placed + 1);
      current.delete(card.key);
      for (const s of span) covered.delete(s.id);
      used.delete(slot.id);
    }
    dfs(i + 1, placed);
  };
  dfs(0, 0);

  const assignments: SlotAssignment[] = [];
  const unplaced: PcieAllocation["unplaced"] = [];
  const finalSlots = new Set([...best.assign.values()].map((s) => s.id));
  for (const card of order) {
    const slot = best.assign.get(card.key);
    if (!slot) {
      const anyPhysical = usable.some((s) => s.physical >= card.physical);
      unplaced.push({
        card,
        reason: anyPhysical
          ? `All slots with an x${card.physical} or wider connector are occupied or covered by adjacent multi-slot cards`
          : `The board has no usable slot with an x${card.physical} physical connector`,
      });
      continue;
    }
    const linkGen = Math.min(card.gen, slot.gen);
    const slotLanes = effectiveLanes(slot, (id) => finalSlots.has(id));
    const linkLanes = card.powerOnly ? 0 : Math.min(card.lanes, slotLanes);
    const covers = spanSlots(slot, card.thickness).map((s) => s.id);
    assignments.push({ card, slot, linkGen, linkLanes, bandwidthGBs: linkBandwidthGBs(linkGen, linkLanes), covers });
  }
  assignments.sort((a, b) => (a.slot.position ?? 99) - (b.slot.position ?? 99));

  const usedOrCovered = new Set<string>([
    ...assignments.map((a) => a.slot.id),
    ...assignments.flatMap((a) => a.covers),
  ]);
  const freeSlots = usable.filter((s) => !usedOrCovered.has(s.id));

  const cpuKeys = [...new Set(usable.map((s) => s.cpu))];
  const perCpu = cpuKeys.map((cpu) => ({
    cpu,
    label: cpu === null ? "Chipset" : `CPU${cpu + 1}`,
    lanesWired: usable.filter((s) => s.cpu === cpu && !s.sharedWith).reduce((n, s) => n + s.lanes, 0),
    lanesUsed: assignments.filter((a) => a.slot.cpu === cpu).reduce((n, a) => n + a.linkLanes, 0),
  }));

  return {
    boardPresent: true,
    assignments,
    unplaced,
    disabledSlots,
    freeSlots,
    layoutKnown,
    lanesUsed: assignments.reduce((n, a) => n + a.linkLanes, 0),
    lanesAvailable: usable.filter((s) => !s.sharedWith).reduce((n, s) => n + s.lanes, 0),
    perCpu,
  };
}
