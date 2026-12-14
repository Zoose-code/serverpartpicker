import type { CategoryKey } from "@/lib/domain/enums";
import type { BuildInput, BuildItemInput, Item, MemoryConfig, PcieAllocation, PowerEstimate } from "./types";
import { allocatePcie } from "./pcie";
import { estimatePower } from "./power";
import { computeMemoryConfig } from "./memory";

/**
 * Read-only view over a build with typed category accessors and lazily
 * computed derived data (PCIe allocation, power, memory configuration) that
 * several rules share.
 */
export class BuildContext {
  readonly items: BuildItemInput[];
  readonly inputVoltage: number;
  private memo = new Map<string, unknown>();

  constructor(input: BuildInput) {
    this.items = input.items.filter((i) => i.quantity > 0);
    this.inputVoltage = input.inputVoltage;
  }

  of<C extends CategoryKey>(category: C): Item<C>[] {
    return this.items.filter((i) => i.product.category === category) as Item<C>[];
  }

  qty(category: CategoryKey): number {
    return this.of(category).reduce((n, i) => n + i.quantity, 0);
  }

  private cached<T>(key: string, fn: () => T): T {
    if (!this.memo.has(key)) this.memo.set(key, fn());
    return this.memo.get(key) as T;
  }

  get cpus(): Item<"cpu">[] {
    return this.of("cpu");
  }
  get cpuCount(): number {
    return this.qty("cpu");
  }
  /** First CPU; multi-model builds are flagged by the pairing rule. */
  get cpu(): Item<"cpu"> | undefined {
    return this.cpus[0];
  }
  get board(): Item<"motherboard"> | undefined {
    return this.of("motherboard")[0];
  }
  get chassis(): Item<"chassis"> | undefined {
    return this.of("chassis")[0];
  }

  /** Sockets that actually have a CPU (assumes all sockets when no CPU is chosen yet). */
  get populatedSockets(): number {
    const board = this.board?.product.specs;
    if (this.cpuCount === 0) return board?.sockets ?? 1;
    return board ? Math.min(this.cpuCount, board.sockets) : this.cpuCount;
  }

  get pcie(): PcieAllocation {
    return this.cached("pcie", () => allocatePcie(this));
  }
  get power(): PowerEstimate {
    return this.cached("power", () => estimatePower(this));
  }
  get memory(): MemoryConfig {
    return this.cached("memory", () => computeMemoryConfig(this));
  }
}

export function itemLabel(item: BuildItemInput): string {
  return item.quantity > 1 ? `${item.quantity}× ${item.product.name}` : item.product.name;
}

export function plural(n: number, word: string, pluralWord?: string): string {
  return `${n} ${n === 1 ? word : (pluralWord ?? `${word}s`)}`;
}

export function fmtGB(gb: number): string {
  if (gb >= 1024 && gb % 1024 === 0) return `${gb / 1024} TB`;
  if (gb >= 1024) return `${(gb / 1024).toFixed(1)} TB`;
  return `${gb} GB`;
}
