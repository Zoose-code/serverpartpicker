import { defineRule } from "../rule";
import { plural } from "../context";
import type { PowerConnector } from "@/lib/domain/enums";

export const psuFitRule = defineRule({
  id: "power.psu-fit",
  group: "power",
  title: "Power supply form factor and input voltage",
  description:
    "ATX/SFX supplies need a chassis with a matching mount; redundant modules only fit chassis of the same module family. Checks PSU length, bay count, and whether each supply operates at the selected input voltage (many server PSUs deliver reduced output or do not run at 100–127 V).",
  run(ctx, out) {
    const psus = ctx.of("psu");
    const chassis = ctx.chassis;
    const cap = ctx.power.capacity;
    for (const name of cap.unsupportedInput) {
      out.fail(
        "PSU does not support this input voltage",
        `${name} has no rated output at ${ctx.inputVoltage} V input. It requires a high-line (200–240 V) circuit. Change the facility voltage setting or choose a full-range supply.`,
        [...psus.map((p) => p.itemId), ...(chassis ? [chassis.itemId] : [])],
      );
    }
    if (!chassis || chassis.product.specs.bladeOnly) return;
    const c = chassis.product.specs;
    if (psus.length === 0) {
      if (c.psu.included) {
        out.pass("PSUs included with chassis", `${chassis.product.name} ships with ${c.psu.included.count}× ${c.psu.included.model}.`, [chassis.itemId]);
      }
      return;
    }
    let modules = 0;
    let atxCount = 0;
    for (const p of psus) {
      const s = p.product.specs;
      const ids = [p.itemId, chassis.itemId];
      if (s.formFactor === "Redundant module") {
        modules += p.quantity;
        if (!c.psu.moduleFamily || c.psu.moduleFamily !== s.moduleFamily) {
          out.fail(
            "Redundant PSU module does not fit",
            `${p.product.name} is a ${s.moduleFamily ?? "proprietary"} hot-swap module. ${chassis.product.name} ${c.psu.moduleFamily ? `takes ${c.psu.moduleFamily} modules` : `uses ${c.psu.formFactors.join("/")} power supplies`}; modules from different families are not interchangeable.`,
            ids,
          );
          continue;
        }
        const included = c.psu.included;
        const sameAsIncluded = included && [p.product.partNumber, p.product.model].some((m) => m && included.model.includes(m.split(" ")[0]));
        if (included && !sameAsIncluded) {
          out.warn(
            "PSU module differs from the chassis' standard supply",
            `${p.product.name} is a ${c.psu.moduleFamily} module, but ${chassis.product.name} ships with ${included.count}× ${included.model}. Modules of the same family share the bay, yet the chassis power distribution board and airflow are qualified for specific models — check the chassis' parts list before replacing them.`,
            ids,
          );
          continue;
        }
        out.pass("PSU module fits", `${p.product.name} fits the ${c.psu.moduleFamily} bays of ${chassis.product.name}.`, ids);
        continue;
      }
      atxCount += p.quantity;
      const accepted = c.psu.formFactors.includes(s.formFactor);
      const sfxInAtx = (s.formFactor === "SFX" || s.formFactor === "SFX-L") && c.psu.formFactors.includes("ATX");
      if (!accepted && !sfxInAtx) {
        out.fail(
          "PSU form factor not supported",
          `${p.product.name} is ${s.formFactor}; ${chassis.product.name} accepts ${c.psu.formFactors.join(", ") || "no standard PSUs"}${c.psu.moduleFamily ? ` (${c.psu.moduleFamily} redundant modules)` : ""}.`,
          ids,
        );
        continue;
      }
      if (!accepted && sfxInAtx) {
        if (s.atxBracketIncluded) out.pass("SFX PSU in ATX mount", `${p.product.name} includes an SFX-to-ATX bracket for ${chassis.product.name}'s ATX mount.`, ids);
        else out.warn("SFX PSU needs an ATX bracket", `${chassis.product.name} has an ATX PSU mount; ${p.product.name} needs an SFX-to-ATX adapter bracket.`, ids);
      }
      if (c.psu.maxPsuLengthMm !== null && s.lengthMm !== null && s.lengthMm > c.psu.maxPsuLengthMm) {
        out.fail("PSU too long", `${p.product.name} is ${s.lengthMm} mm long; ${chassis.product.name} fits PSUs up to ${c.psu.maxPsuLengthMm} mm.`, ids);
      } else if (accepted) {
        out.pass("PSU fits chassis", `${p.product.name} (${s.formFactor}${s.lengthMm ? `, ${s.lengthMm} mm` : ""}) fits ${chassis.product.name}.`, ids);
      }
    }
    if (modules > 0 && c.psu.bays > 0 && modules > c.psu.bays) {
      out.fail("Too many PSU modules", `${modules} PSU modules selected; ${chassis.product.name} has ${plural(c.psu.bays, "PSU bay")}.`, [...psus.map((p) => p.itemId), chassis.itemId]);
    }
    if (atxCount > 1) {
      out.warn(
        "Multiple ATX power supplies",
        `${atxCount} ATX supplies are not redundant: each powers different components and they must be started together (add-on sync board). Prefer a single supply or a redundant-PSU chassis.`,
        psus.map((p) => p.itemId),
      );
    }
  },
});

export const psuCapacityRule = defineRule({
  id: "power.capacity",
  group: "power",
  title: "Power supply capacity and redundancy",
  description:
    "Compares the estimated maximum load (CPU TDP, GPU board power, and per-component estimates) with the PSU output at the selected input voltage. Above capacity is incompatible; above 80% of capacity, or above the N+1 redundant capacity of hot-swap supplies, is a warning.",
  run(ctx, out) {
    const p = ctx.power;
    const cap = p.capacity;
    if (cap.source === "none" || p.totalW === 0) return;
    const ids = [...ctx.of("psu").map((x) => x.itemId), ...(cap.source === "chassis-included" && ctx.chassis ? [ctx.chassis.itemId] : [])];
    const loadIds = [...ids, ...ctx.of("gpu").map((g) => g.itemId), ...ctx.cpus.map((c) => c.itemId)];
    if (cap.totalW === 0) return; // input voltage failure reported by psu-fit
    const pct = Math.round((p.totalW / cap.totalW) * 100);
    const details = [cap.description, `Estimated load ${p.totalW} W (CPU ${p.cpuW} W, GPU ${p.gpuW} W, rest ${p.totalW - p.cpuW - p.gpuW} W)`];
    if (p.totalW > cap.totalW) {
      out.fail(
        "Insufficient PSU capacity",
        `Estimated maximum load is ${p.totalW} W but the power supplies deliver ${cap.totalW} W at ${ctx.inputVoltage} V. Recommended capacity: ≥ ${p.recommendedW} W.`,
        loadIds,
        details,
      );
      return;
    }
    if (cap.redundantW !== null) {
      if (p.totalW > cap.redundantW) {
        out.warn(
          "Load exceeds redundant capacity",
          `${cap.modules} modules provide ${cap.totalW} W combined, but with one module failed only ${cap.redundantW} W remains — less than the ${p.totalW} W load. The system runs, but is not N+1 redundant${ctx.inputVoltage < 200 ? "; 200–240 V input would raise per-module output" : ""}.`,
          loadIds,
          details,
        );
      } else {
        out.pass("Redundant capacity", `${p.totalW} W load fits within ${cap.redundantW} W N+1 capacity (${pct}% of ${cap.totalW} W total).`, ids, details);
      }
      return;
    }
    if (pct > 80) {
      out.warn(
        "PSU heavily loaded",
        `Estimated load is ${pct}% of the ${cap.totalW} W rating. Sustained load above ~80% reduces efficiency and headroom for transient spikes (high-power GPUs can briefly exceed board power). Recommended: ≥ ${p.recommendedW} W.`,
        loadIds,
        details,
      );
    } else {
      out.pass("PSU capacity sufficient", `Estimated load ${p.totalW} W is ${pct}% of ${cap.totalW} W.`, ids, details);
    }
    if (cap.modules === 1 && ctx.chassis && ctx.chassis.product.specs.type !== "Tower") {
      out.note("No PSU redundancy", "A single power supply is a single point of failure; rackmount servers normally use 1+1 redundant supplies.", ids);
    }
  },
});

type Supply = { eps8: number; pcie8: number; h12v2x6: number };

export const connectorsRule = defineRule({
  id: "power.connectors",
  group: "power",
  title: "Power connectors",
  description:
    "Counts the EPS 8-pin (CPU), PCIe 8-pin and 12V-2x6/12VHPWR connectors required by the motherboard and GPUs against what the PSU (or the chassis power distribution board for redundant-PSU chassis) provides. Data-center GPUs that use an EPS/CPU 8-pin connector are not satisfied by PCIe 8-pin cables. 16-pin demand may be met with an adapter from spare PCIe 8-pin cables (warning).",
  run(ctx, out) {
    const gpus = ctx.of("gpu").filter((g) => g.product.specs.formFactor === "PCIe");
    const board = ctx.board;
    if (!gpus.length && !board) return;

    let supply: Supply | null = null;
    let supplySource = "";
    const atx = ctx.of("psu").filter((p) => p.product.specs.formFactor !== "Redundant module");
    if (atx.length) {
      if (atx.some((p) => p.product.specs.connectors === null)) {
        const cabledGpus = gpus.filter((g) => g.product.specs.powerConnectors === null || g.product.specs.powerConnectors.length > 0);
        if (cabledGpus.length) {
          out.warn(
            "PSU connector list unknown",
            `The connector complement of the selected PSU is not published in our data, so the power cables for ${cabledGpus.map((g) => g.product.name).join(", ")} and the board's EPS 8-pin inputs could not be counted. Verify cable counts manually.`,
            [...atx.map((p) => p.itemId), ...cabledGpus.map((g) => g.itemId)],
          );
        } else {
          out.note(
            "PSU connector list unknown",
            "The PSU's connector complement is not in our data. No GPU needs auxiliary power, so only the board's 24-pin and EPS 8-pin inputs need checking against the PSU's cable list.",
            atx.map((p) => p.itemId),
          );
        }
        return;
      }
      supply = atx.reduce<Supply>(
        (s, p) => ({
          eps8: s.eps8 + p.product.specs.connectors!.eps8 * p.quantity,
          pcie8: s.pcie8 + p.product.specs.connectors!.pcie8 * p.quantity,
          h12v2x6: s.h12v2x6 + p.product.specs.connectors!.h12v2x6 * p.quantity,
        }),
        { eps8: 0, pcie8: 0, h12v2x6: 0 },
      );
      supplySource = atx.map((p) => p.product.name).join(" + ");
    } else if (ctx.chassis && (ctx.of("psu").length || ctx.chassis.product.specs.psu.included)) {
      const pdb = ctx.chassis.product.specs.psu.pdbConnectors;
      if (!pdb) {
        if (gpus.length) {
          out.warn(
            "GPU power cabling not verifiable",
            `${ctx.chassis.product.name} powers devices through its power distribution board, whose GPU/EPS connector complement is not published in our data. Confirm GPU power cables for ${gpus.map((g) => g.product.name).join(", ")} with the chassis vendor.`,
            [ctx.chassis.itemId, ...gpus.map((g) => g.itemId)],
          );
        }
        return;
      }
      supply = { ...pdb };
      supplySource = `${ctx.chassis.product.name} power distribution board`;
    } else {
      return; // no PSU yet: reported as a missing part
    }

    const demand: Record<PowerConnector, number> = { "12V-2x6": 0, "PCIe 8-pin": 0, "PCIe 6-pin": 0, "EPS 8-pin": 0 };
    const unknown: string[] = [];
    for (const g of gpus) {
      const pc = g.product.specs.powerConnectors;
      if (pc === null) {
        unknown.push(g.product.name);
        continue;
      }
      for (const c of pc) demand[c.type] += c.count * g.quantity;
    }
    const boardEps = board?.product.specs.power.eps8 ?? 0;
    demand["EPS 8-pin"] += boardEps;
    const allIds = [...gpus.map((g) => g.itemId), ...(board ? [board.itemId] : []), ...ctx.of("psu").map((p) => p.itemId)];

    if (unknown.length) {
      out.warn("GPU power connectors not published", `Power connector requirements for ${unknown.join(", ")} are not in our data; they were excluded from the connector count.`, gpus.filter((g) => unknown.includes(g.product.name)).map((g) => g.itemId));
    }

    const problems: string[] = [];
    let severity: "pass" | "warn" | "fail" = "pass";
    // EPS: never substitutable by PCIe cables.
    if (demand["EPS 8-pin"] > supply.eps8) {
      severity = "fail";
      problems.push(`EPS/CPU 8-pin: need ${demand["EPS 8-pin"]} (board ${boardEps}${demand["EPS 8-pin"] - boardEps ? `, GPUs ${demand["EPS 8-pin"] - boardEps}` : ""}), ${supplySource} provides ${supply.eps8}. EPS 8-pin and PCIe 8-pin are keyed and wired differently and must not be substituted.`);
    }
    // PCIe 8-pin (6-pin demand can be met by 6+2 connectors).
    const pcieDemand = demand["PCIe 8-pin"] + demand["PCIe 6-pin"];
    let sparePcie = supply.pcie8 - pcieDemand;
    if (sparePcie < 0) {
      severity = "fail";
      problems.push(`PCIe 8-pin: need ${pcieDemand}, ${supplySource} provides ${supply.pcie8}.`);
    }
    // 16-pin
    const deficit16 = demand["12V-2x6"] - supply.h12v2x6;
    if (deficit16 > 0) {
      const needing = gpus.filter((g) => g.product.specs.powerConnectors?.some((c) => c.type === "12V-2x6"));
      const perAdapter = needing.length ? Math.max(...needing.map((g) => Math.ceil(Math.min(600, g.product.specs.boardPowerW) / 150))) : 4;
      const required = deficit16 * perAdapter;
      if (sparePcie >= required) {
        if (severity === "pass") severity = "warn";
        problems.push(`12V-2x6: need ${demand["12V-2x6"]}, ${supplySource} has ${supply.h12v2x6} native. The remaining ${deficit16} can use ${perAdapter}× PCIe 8-pin adapters (${required} of ${Math.max(0, sparePcie)} spare cables). Use the adapter supplied by the GPU vendor and seat it fully.`);
        sparePcie -= required;
      } else {
        severity = "fail";
        problems.push(`12V-2x6: need ${demand["12V-2x6"]}, ${supplySource} has ${supply.h12v2x6} native and only ${Math.max(0, sparePcie)} spare PCIe 8-pin cables for adapters (${required} needed).`);
      }
    }
    const summary = `Required — EPS 8-pin: ${demand["EPS 8-pin"]}, PCIe 8-pin: ${pcieDemand}, 12V-2x6: ${demand["12V-2x6"]}. Available — EPS: ${supply.eps8}, PCIe: ${supply.pcie8}, 12V-2x6: ${supply.h12v2x6}.`;
    if (severity === "fail") out.fail("Not enough power connectors", problems.join(" "), allIds, [summary]);
    else if (severity === "warn") out.warn("Power connectors via adapters", problems.join(" "), allIds, [summary]);
    else out.pass("Power connectors sufficient", summary, allIds);
    if (board && board.product.specs.power.eps8 === null && atx.length) {
      out.note("Board CPU power connectors not listed", `The number of EPS 8-pin connectors ${board.product.name} needs is not in our data and was not counted. Most server boards need 1–2 per socket.`, [board.itemId]);
    }
  },
});

export const powerRules = [psuFitRule, psuCapacityRule, connectorsRule];
