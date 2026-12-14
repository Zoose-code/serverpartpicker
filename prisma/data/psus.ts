import { products } from "./types";

export const PSUS = products("psu", [
  {
    slug: "seasonic-prime-tx-1600", subtype: "ATX PSU", manufacturer: "seasonic", model: "PRIME TX-1600 (ATX 3.1)", series: "PRIME TX",
    specStatus: "CROSS_CHECKED",
    sources: [
      { label: "Seasonic PRIME TX (ATX 3) series", url: "https://seasonic.com/atx3-prime-tx/" },
      { label: "Seasonic PRIME TX-1600 Noctua Edition connector list", url: "https://www.noctua.at/en/products/seasonic-prime-tx-1600-noctua-edition/specifications" },
    ],
    notes: "Current units ship with 12V-2x6 cables (earlier units: 12VHPWR). Unit length not recorded.",
    sample: { priceUsd: 520, availability: "IN_STOCK" },
    specs: { formFactor: "ATX", moduleFamily: null, wattage: 1600, outputByInput: [], efficiency: "80 PLUS Titanium", atxVersion: "ATX 3.1", modular: "full", connectors: { atx24: 1, eps8: 3, pcie8: 6, h12v2x6: 2, sata: 16, molex: null }, lengthMm: null, atxBracketIncluded: false },
  },
  {
    slug: "corsair-hx1500i-2023", subtype: "ATX PSU", manufacturer: "corsair", model: "HX1500i (2023)", partNumber: "CP-9020261-NA", series: "HXi",
    specStatus: "CROSS_CHECKED",
    sources: [{ label: "Corsair HX1500i product page", url: "https://www.corsair.com/us/en/p/psu/cp-9020261-na/hx1500i-fully-modular-ultra-low-noise-platinum-atx-1500-watt-pc-power-supply-cp-9020261-na" }],
    notes: "Connector counts from retailer listings: 1× 12VHPWR, 7× PCIe 6+2, 2× EPS. Unit length differs between sources (180 vs 200 mm) and is not recorded.",
    sample: { priceUsd: 330, availability: "IN_STOCK" },
    specs: { formFactor: "ATX", moduleFamily: null, wattage: 1500, outputByInput: [], efficiency: "80 PLUS Platinum", atxVersion: "ATX 3.0", modular: "full", connectors: { atx24: 1, eps8: 2, pcie8: 7, h12v2x6: 1, sata: 8, molex: 8 }, lengthMm: null, atxBracketIncluded: false },
  },
  {
    slug: "corsair-sf1000-2024", subtype: "SFX PSU", manufacturer: "corsair", model: "SF1000 (2024, ATX 3.1)", partNumber: "CP-9020257-NA", series: "SF",
    specStatus: "INCOMPLETE",
    sources: [{ label: "Corsair SF1000 product page", url: "https://www.corsair.com/us/en/p/psu/cp-9020257-na/sf-series-sf1000-fully-modular-80-plus-platinum-sfx-power-supply-cp-9020257-na" }],
    notes: "SFX unit (100 × 125 × 63.5 mm) with SFX-to-ATX bracket. Full connector complement not recorded.",
    sample: { priceUsd: 270, availability: "IN_STOCK" },
    specs: { formFactor: "SFX", moduleFamily: null, wattage: 1000, outputByInput: [], efficiency: "80 PLUS Platinum", atxVersion: "ATX 3.1", modular: "full", connectors: null, lengthMm: 100, atxBracketIncluded: true },
  },
  {
    slug: "seasonic-focus-gx-1000-atx3", subtype: "ATX PSU", manufacturer: "seasonic", model: "FOCUS GX-1000 (ATX 3)", series: "FOCUS GX",
    specStatus: "INCOMPLETE", notes: "80 PLUS Gold example. Connector complement not recorded in our data.",
    sample: { priceUsd: 190, availability: "IN_STOCK" },
    specs: { formFactor: "ATX", moduleFamily: null, wattage: 1000, outputByInput: [], efficiency: "80 PLUS Gold", atxVersion: "ATX 3.0", modular: "full", connectors: null, lengthMm: null, atxBracketIncluded: false },
  },
  {
    slug: "supermicro-pws-2k04a-1r", subtype: "Redundant PSU module", manufacturer: "supermicro", model: "PWS-2K04A-1R 2000W Titanium", partNumber: "PWS-2K04A-1R", series: "PWS 1U",
    specStatus: "CROSS_CHECKED",
    sources: [{ label: "Supermicro SC747BTQ-R2K04B (PSU ratings by input)", url: "https://www.supermicro.com/en/products/chassis/4U/747/SC747BTQ-R2K04B" }],
    notes: "1000 W at 100–127 V, 2000 W at 200–240 V.",
    sample: { priceUsd: 420, availability: "IN_STOCK" },
    specs: { formFactor: "Redundant module", moduleFamily: "Supermicro 1U redundant", wattage: 2000, outputByInput: [{ minV: 100, maxV: 127, watts: 1000 }, { minV: 200, maxV: 240, watts: 2000 }], efficiency: "80 PLUS Titanium", atxVersion: null, modular: "n/a", connectors: null, lengthMm: null, atxBracketIncluded: false },
  },
  {
    slug: "supermicro-pws-1k23a-1r", subtype: "Redundant PSU module", manufacturer: "supermicro", model: "PWS-1K23A-1R 1200W Titanium", partNumber: "PWS-1K23A-1R", series: "PWS 1U",
    specStatus: "COMPILED",
    sources: [{ label: "Supermicro CSE-846BE1C-R1K23B (1000/1200 W Titanium)", url: "https://www.supermicro.com/en/products/chassis/4u/846/sc846be1c-r1k23b" }],
    notes: "1000 W at 100–127 V, 1200 W at 200–240 V.",
    sample: { priceUsd: 260, availability: "IN_STOCK" },
    specs: { formFactor: "Redundant module", moduleFamily: "Supermicro 1U redundant", wattage: 1200, outputByInput: [{ minV: 100, maxV: 127, watts: 1000 }, { minV: 200, maxV: 240, watts: 1200 }], efficiency: "80 PLUS Titanium", atxVersion: null, modular: "n/a", connectors: null, lengthMm: null, atxBracketIncluded: false },
  },
  {
    slug: "hpe-1600w-flex-slot-platinum", subtype: "Redundant PSU module", manufacturer: "hpe", model: "1600W Flex Slot Platinum Hot Plug Low Halogen PSU", partNumber: "830272-B21", series: "Flex Slot",
    specStatus: "COMPILED",
    notes: "HPE ProLiant Flex Slot module; high-line (200–240 V) input only.",
    sample: { priceUsd: 350, availability: "IN_STOCK" },
    specs: { formFactor: "Redundant module", moduleFamily: "HPE Flex Slot", wattage: 1600, outputByInput: [{ minV: 200, maxV: 240, watts: 1600 }], efficiency: "80 PLUS Platinum", atxVersion: null, modular: "n/a", connectors: null, lengthMm: null, atxBracketIncluded: false },
  },
]);
