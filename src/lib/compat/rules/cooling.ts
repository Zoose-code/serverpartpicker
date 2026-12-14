import { defineRule } from "../rule";
import { plural } from "../context";

const isCpuCooler = (t: string) => t !== "Fan";

export const coolerSocketRule = defineRule({
  id: "cooling.cooler-socket",
  group: "cooling",
  title: "CPU cooler socket and count",
  description:
    "Each CPU needs a cooler whose mounting supports the CPU socket. Flags missing coolers (unless the board bundles heatsinks), surplus coolers, and socket mismatches.",
  run(ctx, out) {
    const coolers = ctx.of("cooler").filter((c) => isCpuCooler(c.product.specs.type));
    const cpus = ctx.cpus;
    if (!cpus.length) return;
    const nCool = coolers.reduce((n, c) => n + c.quantity, 0);
    const included = ctx.board?.product.specs.includedCooling;
    if (nCool < ctx.cpuCount) {
      if (included && nCool === 0) {
        out.pass("Heatsinks bundled with board", `${ctx.board!.product.name} retail package includes: ${included}. Confirm they suit your chassis height.`, [ctx.board!.itemId]);
      } else if (nCool > 0) {
        out.warn("Not every CPU has a cooler", `${plural(ctx.cpuCount, "CPU")} but ${plural(nCool, "cooler")}. Add ${ctx.cpuCount - nCool} more.`, [...coolers.map((c) => c.itemId), ...cpus.map((c) => c.itemId)]);
      }
    } else if (nCool > ctx.cpuCount) {
      out.warn("More coolers than CPUs", `${plural(nCool, "CPU cooler")} for ${plural(ctx.cpuCount, "CPU")}.`, coolers.map((c) => c.itemId));
    }
    for (const cool of coolers) {
      for (const cpu of cpus) {
        const socket = cpu.product.specs.socket;
        const ids = [cool.itemId, cpu.itemId];
        if (cool.product.specs.sockets.includes(socket)) {
          out.pass("Cooler supports socket", `${cool.product.name} mounts on ${socket}.`, ids);
        } else {
          out.fail("Cooler does not fit socket", `${cool.product.name} supports ${cool.product.specs.sockets.join(", ")}; ${cpu.product.name} uses ${socket}.`, ids);
        }
      }
    }
  },
});

export const coolerCapacityRule = defineRule({
  id: "cooling.cooler-capacity",
  group: "cooling",
  title: "Cooling capacity",
  description:
    "Compares CPU TDP with the cooler's published rating (warns when the vendor publishes none rather than assuming it is enough), flags passive server heatsinks in tower chassis without ducted airflow, and checks AIO radiator sizes against chassis radiator mounts.",
  run(ctx, out) {
    const coolers = ctx.of("cooler").filter((c) => isCpuCooler(c.product.specs.type));
    const cpu = ctx.cpu;
    const chassis = ctx.chassis?.product.specs;
    for (const cool of coolers) {
      const s = cool.product.specs;
      const ids = [cool.itemId, ...(cpu ? [cpu.itemId] : [])];
      if (cpu) {
        const tdp = Math.max(...ctx.cpus.map((c) => c.product.specs.tdpW));
        if (s.maxTdpW === null) {
          out.warn(
            "Cooler TDP rating not published",
            `${cool.product.manufacturer} does not publish a TDP rating for ${cool.product.name}. Its suitability for a ${tdp} W CPU cannot be verified here — check the manufacturer's CPU compatibility list.`,
            ids,
          );
        } else if (tdp > s.maxTdpW) {
          out.fail("Cooler underrated for CPU", `${cool.product.name} is rated for ${s.maxTdpW} W; the CPU's TDP is ${tdp} W.`, ids);
        } else if (tdp > s.maxTdpW * 0.9) {
          out.warn("Cooler near its limit", `CPU TDP ${tdp} W is within 10% of ${cool.product.name}'s ${s.maxTdpW} W rating; expect higher fan speeds and less headroom in warm racks.`, ids);
        } else {
          out.pass("Cooler capacity", `${cool.product.name} (${s.maxTdpW} W) handles the ${tdp} W CPU.`, ids);
        }
      }
      if (chassis && s.type === "Server passive heatsink" && chassis.airflow === "tower") {
        out.warn(
          "Passive heatsink in a tower chassis",
          `${cool.product.name} has no fan and relies on the high-static-pressure, ducted front-to-back airflow of a server chassis. In ${ctx.chassis!.product.name} add a fan and shroud or choose an active cooler.`,
          [cool.itemId, ctx.chassis!.itemId],
        );
      }
      if (chassis && s.type === "AIO liquid" && s.radiatorMm) {
        if (chassis.radiatorSupportMm.includes(s.radiatorMm)) {
          out.pass("Radiator fits", `${ctx.chassis!.product.name} supports ${s.radiatorMm} mm radiators.`, [cool.itemId, ctx.chassis!.itemId]);
        } else {
          out.fail(
            "Radiator does not fit",
            `${cool.product.name} uses a ${s.radiatorMm} mm radiator; ${ctx.chassis!.product.name} supports ${chassis.radiatorSupportMm.length ? chassis.radiatorSupportMm.map((r) => `${r} mm`).join(", ") : "no radiators"}.`,
            [cool.itemId, ctx.chassis!.itemId],
          );
        }
      }
    }
  },
});

export const gpuAirflowRule = defineRule({
  id: "cooling.gpu-airflow",
  group: "cooling",
  title: "Accelerator airflow",
  description:
    "Passively cooled data-center accelerators depend on chassis fans pushing high-static-pressure air through their heatsinks; a chassis not designed for them is flagged. Also checks the chassis' supported number of double-width GPUs and warns about stacked open-air (axial) cards.",
  run(ctx, out) {
    const chassis = ctx.chassis;
    const gpus = ctx.of("gpu").filter((g) => g.product.specs.formFactor === "PCIe");
    if (!chassis || !gpus.length || chassis.product.specs.bladeOnly) return;
    const c = chassis.product.specs;
    const passive = gpus.filter((g) => g.product.specs.cooling === "passive");
    for (const g of passive) {
      const ids = [g.itemId, chassis.itemId];
      if (c.gpu.passiveAirflow === "none") {
        out.fail(
          "Passive GPU without forced airflow",
          `${g.product.name} has no fan (${g.product.specs.boardPowerW} W passive heatsink). ${chassis.product.name} does not provide the ducted, high-static-pressure airflow it needs; it will thermally throttle or shut down. Use a GPU server chassis or an actively cooled card.`,
          ids,
        );
      } else if (c.gpu.passiveAirflow === "possible") {
        out.warn(
          "Passive GPU cooling not qualified",
          `${chassis.product.name} has front-to-back server airflow but is not qualified for ${g.product.specs.boardPowerW} W passive accelerators. Verify airflow (vendor-specified CFM per card) and fan duty cycle; GPU-optimised chassis are recommended.`,
          ids,
        );
      } else {
        out.pass("Passive GPU airflow", `${chassis.product.name} is designed for passively cooled accelerators.`, ids);
      }
    }
    const wide = gpus.filter((g) => g.product.specs.slotWidth >= 2).reduce((n, g) => n + g.quantity, 0);
    if (c.gpu.maxDoubleWidth !== null && wide > c.gpu.maxDoubleWidth) {
      out.fail(
        "More GPUs than the chassis supports",
        `${plural(wide, "double-width (or wider) GPU")} selected; ${chassis.product.name} supports up to ${c.gpu.maxDoubleWidth}.`,
        [...gpus.map((g) => g.itemId), chassis.itemId],
      );
    }
    const axialCount = gpus.filter((g) => g.product.specs.cooling === "axial" || g.product.specs.cooling === "flow-through").reduce((n, g) => n + g.quantity, 0);
    if (axialCount >= 2) {
      out.warn(
        "Stacked open-air GPUs",
        `${axialCount} open-air (axial/flow-through) cards exhaust heat inside the chassis and recirculate it into neighbouring cards. For dense multi-GPU builds prefer blower or passive server cards, or leave a slot gap between cards.`,
        gpus.filter((g) => g.product.specs.cooling !== "passive" && g.product.specs.cooling !== "blower").map((g) => g.itemId),
      );
    }
  },
});

export const coolingRules = [coolerSocketRule, coolerCapacityRule, gpuAirflowRule];
