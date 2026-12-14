import { defineRule } from "../rule";
import type { PortType } from "@/lib/domain/enums";

/** Port cages and the cage types they physically accept (with a transceiver/DAC of the lower speed). */
const CAGE_ACCEPTS: Partial<Record<PortType, PortType[]>> = {
  "SFP28": ["SFP28", "SFP+"],
  "SFP56": ["SFP56", "SFP28", "SFP+"],
  "QSFP28": ["QSFP28", "QSFP+"],
  "QSFP56": ["QSFP56", "QSFP28", "QSFP+"],
  "QSFP112": ["QSFP112", "QSFP56", "QSFP28"],
  "SFP+": ["SFP+"],
  "QSFP+": ["QSFP+"],
  RJ45: ["RJ45"],
  OSFP: ["OSFP"],
};

export const nicBandwidthRule = defineRule({
  id: "network.link-bandwidth",
  group: "network",
  title: "NIC PCIe bandwidth",
  description:
    "Compares each network adapter's aggregate port bandwidth with the bandwidth of the PCIe link it actually gets (slot generation × width). A dual-port 100 GbE card in a PCIe 3.0 x8 link, for example, cannot run both ports at line rate.",
  run(ctx, out) {
    for (const a of ctx.pcie.assignments.filter((x) => x.card.kind === "nic")) {
      const nic = ctx.of("network").find((n) => n.itemId === a.card.itemId);
      if (!nic) continue;
      const s = nic.product.specs;
      const ports = s.ports * s.portSpeedGbps;
      const cardLimit = s.maxAggregateGbps ?? ports;
      const wanted = Math.min(ports, cardLimit);
      const linkGbps = Math.round(a.bandwidthGBs * 8);
      const ids = [nic.itemId];
      if (linkGbps < wanted * 0.95) {
        out.warn(
          "PCIe link limits NIC throughput",
          `${a.card.label} has ${s.ports}× ${s.portSpeedGbps} Gb/s ports (${wanted} Gb/s${cardLimit < ports ? " card limit" : ""}), but its link in ${a.slot.label} is PCIe ${a.linkGen}.0 x${a.linkLanes} ≈ ${linkGbps} Gb/s per direction.`,
          ids,
        );
      } else {
        out.pass(
          "NIC link bandwidth",
          `${a.card.label}: PCIe ${a.linkGen}.0 x${a.linkLanes} ≈ ${linkGbps} Gb/s per direction for ${wanted} Gb/s of ports.${cardLimit < ports ? ` Note: the card is limited to ${cardLimit} Gb/s aggregate across all ports.` : ""}`,
          ids,
        );
      }
    }
  },
});

export const fabricRule = defineRule({
  id: "network.fabric",
  group: "network",
  title: "Switch and fabric matching",
  description:
    "When switches are part of the build, checks that every adapter has a switch of the same fabric (Ethernet, InfiniBand, Fibre Channel), that switch port cages accept the adapter's port type at its speed (or need breakout cables), and that there are enough switch ports.",
  run(ctx, out) {
    const nics = ctx.of("network");
    const switches = ctx.of("accessory").filter((a) => a.product.specs.kind === "Network switch" && a.product.specs.switch);
    for (const n of nics) {
      const s = n.product.specs;
      if (s.protocol === "Fibre Channel" && !switches.some((sw) => sw.product.specs.switch!.protocol === "Fibre Channel")) {
        out.note("Fibre Channel fabric", `${n.product.name} connects to a Fibre Channel SAN switch or array; FC is not Ethernet.`, [n.itemId]);
      }
    }
    if (!switches.length || !nics.length) return;
    const portsAvailable = new Map<string, number>();
    for (const sw of switches) for (const p of sw.product.specs.switch!.ports) portsAvailable.set(`${sw.itemId}|${p.portType}|${p.speedGbps}`, p.count * sw.quantity);

    for (const n of nics) {
      const s = n.product.specs;
      const ids = [n.itemId, ...switches.map((x) => x.itemId)];
      const fabrics = switches.filter((sw) => sw.product.specs.switch!.protocol === s.protocol || (s.vpi && sw.product.specs.switch!.protocol === "Ethernet"));
      if (!fabrics.length) {
        out.fail(
          "No switch for this fabric",
          `${n.product.name} is a ${s.protocol} adapter${s.vpi ? " (VPI)" : ""}, but the build's switches are ${[...new Set(switches.map((sw) => sw.product.specs.switch!.protocol))].join("/")}. ${s.protocol === "InfiniBand" ? "InfiniBand needs an InfiniBand switch (or a VPI card set to Ethernet mode)." : ""}`,
          ids,
        );
        continue;
      }
      if (s.vpi && !switches.some((sw) => sw.product.specs.switch!.protocol === s.protocol)) {
        out.warn("VPI adapter in Ethernet mode", `${n.product.name} is a VPI card; with only Ethernet switches it must be configured for Ethernet (link type set in firmware).`, ids);
      }
      const needed = s.ports * n.quantity;
      let matched = 0;
      let breakout = false;
      for (const sw of fabrics) {
        for (const p of sw.product.specs.switch!.ports) {
          const accepts = CAGE_ACCEPTS[p.portType] ?? [p.portType];
          const key = `${sw.itemId}|${p.portType}|${p.speedGbps}`;
          const free = portsAvailable.get(key) ?? 0;
          if (accepts.includes(s.portType) && p.speedGbps >= s.portSpeedGbps * 0.99) {
            const use = Math.min(free, needed - matched);
            matched += use;
            portsAvailable.set(key, free - use);
          } else if (p.portType.startsWith("QSFP") && s.portType.startsWith("SFP") && p.speedGbps >= s.portSpeedGbps * 4) {
            breakout = true;
          }
        }
      }
      if (matched >= needed) {
        out.pass("Switch ports available", `${needed} × ${s.portSpeedGbps} Gb/s ${s.portType} ports on the switch for ${n.product.name}. Transceivers or DAC cables are sold separately.`, ids);
      } else if (breakout) {
        out.warn("Breakout cables required", `${n.product.name} uses ${s.portType} ports; the switch has QSFP cages at ≥4× the speed. Use QSFP-to-4×SFP breakout cables (port must support breakout mode).`, ids);
      } else {
        out.warn(
          "Not enough matching switch ports",
          `${n.product.name} needs ${needed} ${s.portType} port(s) at ${s.portSpeedGbps} Gb/s; only ${matched} compatible ports remain on the switch.`,
          ids,
        );
      }
    }
  },
});

export const networkRules = [nicBandwidthRule, fabricRule];
