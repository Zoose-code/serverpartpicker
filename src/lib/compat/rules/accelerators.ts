import { defineRule } from "../rule";

export const moduleFormFactorRule = defineRule({
  id: "accelerators.form-factor",
  group: "accelerators",
  title: "Accelerator form factor",
  description:
    "SXM and OAM accelerators are mezzanine modules that only mount on vendor baseboards (NVIDIA HGX, OCP UBB) inside complete GPU systems. They cannot be installed in PCIe slots and are flagged as incompatible with component-built servers.",
  run(ctx, out) {
    for (const g of ctx.of("gpu")) {
      const s = g.product.specs;
      if (s.formFactor === "PCIe") continue;
      out.fail(
        `${s.formFactor} module is not a PCIe card`,
        `${g.product.name} is an ${s.formFactor} module. It requires a ${s.formFactor === "SXM5" ? "NVIDIA HGX" : "OCP UBB (Universal Baseboard)"} baseboard sold as part of a complete GPU server, and cannot be installed in a motherboard PCIe slot. Choose the PCIe variant or a vendor HGX/UBB system.`,
        [g.itemId],
      );
    }
  },
});

export const multiGpuRule = defineRule({
  id: "accelerators.multi-gpu",
  group: "accelerators",
  title: "Multi-GPU configuration",
  description:
    "Flags mixed GPU vendors or models (no shared high-speed interconnect, uneven performance for tensor parallelism), describes NVLink/Infinity Fabric bridge options, and warns about consumer GeForce cards in data-center deployments (driver licence terms, no ECC VRAM).",
  run(ctx, out) {
    const gpus = ctx.of("gpu");
    const count = gpus.reduce((n, g) => n + g.quantity, 0);
    if (!count) return;
    const ids = gpus.map((g) => g.itemId);
    const vendors = new Set(gpus.map((g) => g.product.manufacturer));
    if (vendors.size > 1) {
      out.warn(
        "Mixed GPU vendors",
        `The build mixes ${[...vendors].join(" and ")} accelerators. They need separate driver stacks (e.g. CUDA and ROCm), cannot share an interconnect, and most frameworks cannot split one model across them.`,
        ids,
      );
    } else if (gpus.length > 1) {
      out.warn(
        "Mixed GPU models",
        `${gpus.map((g) => g.product.name).join(", ")} are different models. Bridges (NVLink/Infinity Fabric) only link identical cards, and tensor-parallel workloads run at the pace of the slowest card.`,
        ids,
      );
    } else if (count > 1) {
      const s = gpus[0].product.specs;
      if (s.multiGpu.interconnect) {
        const max = s.multiGpu.maxLinked;
        out.pass(
          "Matched GPUs",
          `${count}× ${gpus[0].product.name}. ${s.multiGpu.interconnect}${s.multiGpu.bandwidthGBs ? ` (${s.multiGpu.bandwidthGBs} GB/s)` : ""} can link ${max ? `up to ${max} cards per bridge group` : "cards"}; bridges are sold separately.${max && count > max ? ` With ${count} cards you get ${Math.floor(count / max)} bridged group(s); traffic between groups uses PCIe.` : ""}`,
          ids,
          s.multiGpu.note ? [s.multiGpu.note] : undefined,
        );
      } else {
        out.pass("Matched GPUs", `${count}× ${gpus[0].product.name}. This card has no GPU-to-GPU bridge; peer traffic uses PCIe.`, ids);
      }
    }
    const geforce = gpus.filter((g) => g.product.specs.line === "NVIDIA GeForce");
    const rackOrMulti = (ctx.chassis && ctx.chassis.product.specs.type !== "Tower") || count > 1;
    if (geforce.length && rackOrMulti) {
      out.warn(
        "GeForce card in a server",
        "NVIDIA's GeForce driver licence does not permit deployment in data centers (blockchain processing excepted). Fine for a homelab or personal workstation; for data-center use choose RTX PRO or data-center GPUs, which also provide ECC memory and server-qualified cooling.",
        geforce.map((g) => g.itemId),
      );
    }
    const amdConsumer = gpus.filter((g) => g.product.specs.line === "AMD Radeon");
    if (amdConsumer.length && rackOrMulti) {
      out.note("Consumer Radeon in a server", "Consumer Radeon cards lack ECC VRAM and server-qualified cooling; check ROCm support for the specific model before using them for compute.", amdConsumer.map((g) => g.itemId));
    }
    if (count > 1) {
      const per = gpus.map((g) => `${g.product.specs.memoryGB} GB`).join(", ");
      out.note(
        "GPU memory is not pooled",
        `Each accelerator has its own memory (${per}). The total is not a single address space: a model larger than one GPU's memory must be split with tensor/pipeline parallelism, and bridges only speed up the traffic between cards.`,
        ids,
      );
    }
  },
});

export const acceleratorRules = [moduleFormFactorRule, multiGpuRule];
