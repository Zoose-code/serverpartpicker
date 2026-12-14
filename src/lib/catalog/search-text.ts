import { CPU_FAMILIES, type CategoryKey } from "@/lib/domain/enums";
import type { SpecsByCategory } from "@/lib/domain/specs";

interface SearchSource<C extends CategoryKey = CategoryKey> {
  category: C;
  subtype: string;
  manufacturerName: string;
  model: string;
  partNumber?: string | null;
  series?: string | null;
  specs: SpecsByCategory[C];
}

/**
 * Lower-cased text indexed with pg_trgm for product search. Includes the
 * identifying fields plus the spec tokens people search by (socket, memory
 * type, capacity, interface, port speed...).
 */
export function buildSearchText(p: SearchSource): string {
  const tokens: Array<string | number | null | undefined> = [
    p.manufacturerName,
    p.model,
    p.partNumber,
    p.series,
    p.subtype,
    p.category,
  ];
  const s = p.specs as SpecsByCategory[CategoryKey];
  switch (p.category) {
    case "cpu": {
      const c = s as SpecsByCategory["cpu"];
      tokens.push(c.socket, c.codename, c.architecture, `${c.cores} cores`, `${c.cores}c`, CPU_FAMILIES[c.family].label, c.line, c.memory.generation);
      break;
    }
    case "motherboard": {
      const b = s as SpecsByCategory["motherboard"];
      tokens.push(b.socket, b.chipset, b.formFactor, b.sockets === 2 ? "dual socket 2p" : "single socket 1p", ...b.memory.types, b.memory.generation, b.bmc?.controller);
      break;
    }
    case "memory": {
      const m = s as SpecsByCategory["memory"];
      tokens.push(m.generation, m.moduleType, `${m.capacityGB}gb`, `${m.generation}-${m.speedMT}`, m.rankLabel, m.ecc ? "ecc" : "non-ecc");
      break;
    }
    case "gpu": {
      const g = s as SpecsByCategory["gpu"];
      tokens.push(g.line, g.architecture, g.formFactor, `${g.memoryGB}gb`, g.memoryType);
      break;
    }
    case "storage": {
      const d = s as SpecsByCategory["storage"];
      tokens.push(d.kind, d.interface, d.formFactor, d.connector, `${d.capacityTB}tb`, d.segment);
      break;
    }
    case "psu": {
      const x = s as SpecsByCategory["psu"];
      tokens.push(x.formFactor, `${x.wattage}w`, x.efficiency, x.moduleFamily);
      break;
    }
    case "chassis": {
      const x = s as SpecsByCategory["chassis"];
      tokens.push(x.type, x.rackUnits ? `${x.rackUnits}u` : null, ...x.motherboard.formFactors);
      break;
    }
    case "cooler": {
      const x = s as SpecsByCategory["cooler"];
      tokens.push(x.type, ...x.sockets);
      break;
    }
    case "network": {
      const x = s as SpecsByCategory["network"];
      tokens.push(x.protocol, x.controller, x.portType, `${x.portSpeedGbps}g`, `${x.portSpeedGbps}gbe`);
      break;
    }
    case "accessory": {
      const x = s as SpecsByCategory["accessory"];
      tokens.push(x.kind, ...x.protocols, x.connectors);
      break;
    }
  }
  return tokens
    .filter((t) => t !== null && t !== undefined && t !== "")
    .join(" ")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}
