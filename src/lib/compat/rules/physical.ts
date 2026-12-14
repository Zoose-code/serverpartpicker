import { defineRule } from "../rule";

const STANDARD_DIMS: Record<string, { w: number; d: number }> = {
  "Mini-ITX": { w: 6.7, d: 6.7 },
  "Micro-ATX": { w: 9.6, d: 9.6 },
  ATX: { w: 12, d: 9.6 },
  CEB: { w: 12, d: 10.5 },
  "E-ATX": { w: 12, d: 13 },
  "SSI-EEB": { w: 12, d: 13 },
  "EE-ATX": { w: 13.68, d: 13 },
};

export const formFactorRule = defineRule({
  id: "physical.form-factor",
  group: "physical",
  title: "Motherboard fits chassis",
  description:
    "Checks the board form factor and dimensions against the chassis. Notes that 'E-ATX' is not a single standard, that SSI-EEB and E-ATX share dimensions but not all standoff positions, and that blade/modular enclosures accept vendor compute sleds only.",
  run(ctx, out) {
    const board = ctx.board;
    const chassis = ctx.chassis;
    if (!board || !chassis) return;
    const b = board.product.specs;
    const c = chassis.product.specs;
    const ids = [board.itemId, chassis.itemId];
    if (c.bladeOnly) {
      out.fail(
        "Blade enclosure needs vendor sleds",
        `${chassis.product.name} is a modular/blade enclosure. It accepts only the vendor's compute sleds and cannot host a standard motherboard such as ${board.product.name}.`,
        ids,
      );
      return;
    }
    if (b.formFactor === "Proprietary") {
      out.fail("Proprietary board form factor", `${board.product.name} uses a proprietary form factor intended for specific vendor chassis.`, ids);
      return;
    }
    const maxW = c.motherboard.maxWidthIn;
    const maxD = c.motherboard.maxDepthIn;
    const dimsFit = maxW === null || maxD === null ? null : b.widthIn <= maxW + 0.05 && b.depthIn <= maxD + 0.05;
    const dimText = `${b.widthIn}" × ${b.depthIn}"`;
    const listed = c.motherboard.formFactors.includes(b.formFactor);
    const overBy = maxW === null || maxD === null ? 0 : Math.max(b.widthIn - maxW, b.depthIn - maxD);
    if (dimsFit === false && listed && overBy <= 0.25) {
      out.warn(
        "Board slightly exceeds chassis maximum",
        `${board.product.name} (${b.formFactor}, ${dimText}) is ${overBy.toFixed(2)}" larger than the ${maxW}" × ${maxD}" maximum ${chassis.product.name} publishes, although the chassis lists ${b.formFactor} support. Vendors round these figures; check the chassis' motherboard compatibility list or measure the clearance at the drive backplane.`,
        ids,
      );
      return;
    }
    if (dimsFit === false) {
      out.fail(
        "Board too large for chassis",
        `${board.product.name} (${b.formFactor}, ${dimText}) exceeds the largest board ${chassis.product.name} accepts (${maxW}" × ${maxD}").`,
        ids,
      );
      return;
    }
    if (listed) {
      const std = STANDARD_DIMS[b.formFactor];
      const oversize = std && (b.widthIn > std.w + 0.05 || b.depthIn > std.d + 0.05);
      if (oversize && dimsFit === null) {
        out.warn(
          "Non-standard board dimensions",
          `${board.product.name} is sold as ${b.formFactor} but measures ${dimText} (standard ${b.formFactor} is ${std.w}" × ${std.d}"). The chassis does not publish maximum board dimensions; check clearance near the drive cage.`,
          ids,
        );
      } else {
        out.pass("Form factor supported", `${chassis.product.name} supports ${b.formFactor} boards (${dimText}).`, ids);
      }
      return;
    }
    if (b.formFactor === "SSI-EEB" && c.motherboard.formFactors.includes("E-ATX")) {
      out.warn(
        "SSI-EEB board in E-ATX chassis",
        `${board.product.name} is SSI-EEB (${dimText}). ${chassis.product.name} lists E-ATX: the outline is the same 12" × 13", but SSI-EEB uses some different standoff positions. Most boards can be mounted, possibly with standoffs moved.`,
        ids,
      );
      return;
    }
    if (b.formFactor === "E-ATX" && c.motherboard.formFactors.includes("SSI-EEB")) {
      out.warn("E-ATX board in SSI-EEB chassis", `Outline ${dimText} fits, but E-ATX and SSI-EEB standoff patterns differ; verify mounting holes.`, ids);
      return;
    }
    if (dimsFit) {
      out.warn(
        "Form factor not explicitly listed",
        `${chassis.product.name} does not list ${b.formFactor}, but the board's ${dimText} outline is within the chassis' published maximum. Standoff alignment is not guaranteed.`,
        ids,
      );
      return;
    }
    out.fail(
      "Form factor not supported",
      `${chassis.product.name} supports ${c.motherboard.formFactors.join(", ")}; ${board.product.name} is ${b.formFactor} (${dimText}).`,
      ids,
    );
  },
});

export const gpuClearanceRule = defineRule({
  id: "physical.gpu-clearance",
  group: "physical",
  title: "GPU length and connector clearance",
  description:
    "Compares each graphics card's length with the chassis' maximum, warns when the chassis does not publish a limit, and flags top-mounted 16-pin power connectors on tall cards in rackmount chassis where cable bend radius can collide with the lid.",
  run(ctx, out) {
    const chassis = ctx.chassis;
    if (!chassis || chassis.product.specs.bladeOnly) return;
    const c = chassis.product.specs;
    for (const g of ctx.of("gpu")) {
      const s = g.product.specs;
      if (s.formFactor !== "PCIe") continue;
      const ids = [g.itemId, chassis.itemId];
      if (s.lengthMm === null) {
        out.warn("GPU length unknown", `${g.product.name}'s length is not in our data; verify it fits ${chassis.product.name}.`, ids);
      } else if (c.maxGpuLengthMm === null) {
        out.warn(
          "Chassis GPU clearance not published",
          `${g.product.name} is ${s.lengthMm} mm long. ${chassis.product.name} does not publish a maximum card length, so the fit cannot be verified.`,
          ids,
        );
      } else if (s.lengthMm > c.maxGpuLengthMm) {
        out.fail("GPU too long", `${g.product.name} is ${s.lengthMm} mm long; ${chassis.product.name} fits cards up to ${c.maxGpuLengthMm} mm.`, ids);
      } else {
        out.pass("GPU length fits", `${g.product.name} (${s.lengthMm} mm) fits within ${c.maxGpuLengthMm} mm (${Math.round(c.maxGpuLengthMm - s.lengthMm)} mm spare).`, ids);
      }
      if (c.type !== "Tower" && c.rackUnits !== null && c.rackUnits <= 4 && s.powerConnectorLocation === "top" && (s.heightMm ?? 0) >= 120) {
        out.warn(
          "Top power connector in rackmount chassis",
          `${g.product.name} is ${s.heightMm} mm tall with a top-mounted power connector. In a ${c.rackUnits}U chassis the cable's bend radius can hit the lid; plan for a 90° connector or low-profile cable.`,
          ids,
        );
      }
    }
  },
});

export const coolerClearanceRule = defineRule({
  id: "physical.cooler-clearance",
  group: "physical",
  title: "CPU cooler height",
  description:
    "Checks cooler height against the chassis' maximum, and rack-rated coolers (e.g. '4U compliant') against the chassis height in rack units. Tower coolers without a rack rating are flagged in rackmount chassis when the chassis does not publish a cooler limit.",
  run(ctx, out) {
    const chassis = ctx.chassis;
    if (!chassis || chassis.product.specs.bladeOnly) return;
    const c = chassis.product.specs;
    for (const cool of ctx.of("cooler")) {
      const s = cool.product.specs;
      if (s.type === "Fan") continue;
      const ids = [cool.itemId, chassis.itemId];
      if (s.type === "AIO liquid" || s.type === "Custom loop block") continue; // radiator check in cooling rule
      if (c.maxCoolerHeightMm !== null && s.heightMm !== null) {
        if (s.heightMm > c.maxCoolerHeightMm) {
          out.fail("Cooler too tall", `${cool.product.name} is ${s.heightMm} mm tall; ${chassis.product.name} allows ${c.maxCoolerHeightMm} mm.`, ids);
        } else {
          out.pass("Cooler height fits", `${cool.product.name} (${s.heightMm} mm) fits under ${c.maxCoolerHeightMm} mm.`, ids);
        }
        continue;
      }
      if (c.rackUnits !== null) {
        if (s.minRackUnits !== null) {
          if (s.minRackUnits > c.rackUnits) {
            out.fail("Cooler needs a taller chassis", `${cool.product.name} is designed for ${s.minRackUnits}U and taller chassis; ${chassis.product.name} is ${c.rackUnits}U.`, ids);
          } else {
            out.pass("Rack height compatible", `${cool.product.name} is rated for ${s.minRackUnits}U+ chassis; ${chassis.product.name} is ${c.rackUnits}U.`, ids);
          }
        } else {
          out.fail(
            "Tower cooler in rackmount chassis",
            `${cool.product.name} is a tower cooler${s.heightMm ? ` (${s.heightMm} mm)` : ""} with no rack-height rating. It will not fit under the lid of a ${c.rackUnits}U chassis — 4U-compliant coolers are typically around 145 mm or less.`,
            ids,
          );
        }
      } else {
        out.warn("Cooler clearance unknown", `${chassis.product.name} does not publish a maximum cooler height; verify ${cool.product.name}${s.heightMm ? ` (${s.heightMm} mm)` : ""} fits.`, ids);
      }
    }
  },
});

export const rackRule = defineRule({
  id: "physical.rack",
  group: "physical",
  title: "Rack depth and height",
  description: "When a rack is part of the build, checks the chassis depth against the rack's supported mounting depth and the chassis height against rack units.",
  run(ctx, out) {
    const racks = ctx.of("accessory").filter((a) => a.product.specs.kind === "Rack" && a.product.specs.rack);
    const chassis = ctx.chassis;
    if (!racks.length || !chassis) return;
    const c = chassis.product.specs;
    for (const r of racks) {
      const rack = r.product.specs.rack!;
      const ids = [r.itemId, chassis.itemId];
      if (c.type === "Tower") {
        out.warn("Tower chassis in a rack", `${chassis.product.name} is a tower; it needs a rack shelf or a rack-conversion kit to mount in ${r.product.name}.`, ids);
        continue;
      }
      if (c.depthMm === null) {
        out.warn("Chassis depth unknown", `${chassis.product.name}'s depth is not published; verify it fits ${r.product.name} (${rack.minDepthMm}–${rack.maxDepthMm} mm mounting depth).`, ids);
      } else if (c.depthMm > rack.maxDepthMm) {
        out.fail("Chassis too deep for rack", `${chassis.product.name} is ${c.depthMm} mm deep; ${r.product.name} supports equipment up to ${rack.maxDepthMm} mm.`, ids);
      } else {
        out.pass("Fits rack depth", `${chassis.product.name} (${c.depthMm} mm deep) fits ${r.product.name}.`, ids);
      }
    }
  },
});

export const physicalRules = [formFactorRule, gpuClearanceRule, coolerClearanceRule, rackRule];
