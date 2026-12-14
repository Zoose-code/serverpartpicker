import type { CoolerSpecs } from "../../src/lib/domain/specs";
import { products } from "./types";

const none: Omit<CoolerSpecs, "type" | "sockets"> = {
  maxTdpW: null,
  heightMm: null,
  minRackUnits: null,
  fans: null,
  radiatorMm: null,
  airflowM3h: null,
  fanSizeMm: null,
  maxRpm: null,
};

export const COOLERS = products("cooler", [
  {
    slug: "arctic-freezer-4u-sp5", subtype: "Server active heatsink", manufacturer: "arctic", model: "Freezer 4U-SP5", partNumber: "ACFRE00158A",
    specStatus: "CROSS_CHECKED",
    sources: [{ label: "ServeTheHome review", url: "https://www.servethehome.com/arctic-freezer-4u-sp5-mini-review-a-great-amd-sp5-cooler/" }],
    notes: "Rated 360 W TDP; 145 mm tall, fits 4U and taller. Reviewers note fan cables can be short on server boards.",
    sample: { priceUsd: 60, availability: "IN_STOCK" },
    specs: { ...none, type: "Server active heatsink", sockets: ["SP5"], maxTdpW: 360, heightMm: 145, minRackUnits: 4, fans: "2× 120 mm PWM, 300–3300 rpm", fanSizeMm: 120, maxRpm: 3300 },
  },
  {
    slug: "dynatron-j2", subtype: "Server passive heatsink", manufacturer: "dynatron", model: "J2 (SP5 passive, 1U)", partNumber: "J2",
    specStatus: "CROSS_CHECKED",
    sources: [{ label: "Dynatron J-2 product brief", url: "https://www.servershop-bayern.de/mediafiles/Sonstiges/Dynatron%20J-2%20product%20brief%20EN.pdf" }],
    notes: "Passive heatsink for 1U and taller servers; relies on chassis airflow. Manufacturer sheet lists up to 300 W (one retailer lists 260 W).",
    sample: { priceUsd: 70, availability: "IN_STOCK" },
    specs: { ...none, type: "Server passive heatsink", sockets: ["SP5"], maxTdpW: 300, minRackUnits: 1 },
  },
  {
    slug: "noctua-nh-u14s-tr5-sp6", subtype: "Tower air cooler", manufacturer: "noctua", model: "NH-U14S TR5-SP6",
    specStatus: "CROSS_CHECKED", sources: [{ label: "Noctua NH-U14S TR5-SP6 specifications", url: "https://www.noctua.at/en/products/nh-u14s-tr5-sp6/specifications" }],
    notes: "165 mm with fans — too tall for 4U rack chassis. Noctua does not publish TDP ratings.",
    sample: { priceUsd: 150, availability: "IN_STOCK" },
    specs: { ...none, type: "Tower air", sockets: ["sTR5", "SP6"], heightMm: 165, fans: "NF-A15 140 mm", fanSizeMm: 140 },
  },
  {
    slug: "noctua-nh-d9-tr5-sp6-4u", subtype: "Server active heatsink", manufacturer: "noctua", model: "NH-D9 TR5-SP6 4U",
    specStatus: "CROSS_CHECKED", sources: [{ label: "Phoronix review", url: "https://Phoronix.com/review/noctua-sp6-cooling" }],
    notes: "134 mm dual-tower cooler designed for 4U chassis.",
    sample: { priceUsd: 130, availability: "IN_STOCK" },
    specs: { ...none, type: "Server active heatsink", sockets: ["sTR5", "SP6"], heightMm: 134, minRackUnits: 4, fans: "2× 92 mm", fanSizeMm: 92 },
  },
  {
    slug: "noctua-nh-u12s-dx-4677", subtype: "Tower air cooler", manufacturer: "noctua", model: "NH-U12S DX-4677",
    specStatus: "CROSS_CHECKED", sources: [{ label: "Noctua case compatibility table", url: "https://ncc.noctua.at/cases/model/P5-162" }],
    notes: "158 mm tower cooler for LGA4677 (Xeon Scalable / Xeon W).",
    sample: { priceUsd: 120, availability: "IN_STOCK" },
    specs: { ...none, type: "Tower air", sockets: ["LGA4677"], heightMm: 158, fans: "NF-A12x25 120 mm", fanSizeMm: 120 },
  },
  {
    slug: "noctua-nh-d9-dx-4677-4u", subtype: "Server active heatsink", manufacturer: "noctua", model: "NH-D9 DX-4677 4U",
    specStatus: "COMPILED", notes: "4U-compliant cooler for LGA4677. Height not recorded.",
    sample: { priceUsd: 120, availability: "IN_STOCK" },
    specs: { ...none, type: "Server active heatsink", sockets: ["LGA4677"], minRackUnits: 4, fans: "2× 92 mm", fanSizeMm: 92 },
  },
  {
    slug: "noctua-nh-d15-g2", subtype: "Tower air cooler", manufacturer: "noctua", model: "NH-D15 G2",
    specStatus: "COMPILED", notes: "Dual-tower desktop cooler (168 mm).",
    sample: { priceUsd: 150, availability: "IN_STOCK" },
    specs: { ...none, type: "Tower air", sockets: ["AM5", "LGA1700", "LGA1851"], heightMm: 168, fans: "2× 140 mm", fanSizeMm: 140 },
  },
  {
    slug: "arctic-liquid-freezer-iii-360", subtype: "AIO liquid cooler", manufacturer: "arctic", model: "Liquid Freezer III 360",
    specStatus: "COMPILED", notes: "360 mm AIO for desktop sockets.",
    sample: { priceUsd: 110, availability: "IN_STOCK" },
    specs: { ...none, type: "AIO liquid", sockets: ["AM5", "LGA1700", "LGA1851"], radiatorMm: 360, fans: "3× 120 mm", fanSizeMm: 120 },
  },
  {
    slug: "noctua-nf-a12x25-pwm", subtype: "Fan", manufacturer: "noctua", model: "NF-A12x25 PWM",
    specStatus: "COMPILED", sample: { priceUsd: 33, availability: "IN_STOCK" },
    specs: { ...none, type: "Fan", sockets: [], fanSizeMm: 120, maxRpm: 2000, airflowM3h: 102.1 },
  },
  {
    slug: "noctua-nf-a8-pwm", subtype: "Fan", manufacturer: "noctua", model: "NF-A8 PWM",
    specStatus: "COMPILED", sample: { priceUsd: 20, availability: "IN_STOCK" },
    specs: { ...none, type: "Fan", sockets: [], fanSizeMm: 80, maxRpm: 2200, airflowM3h: 55.5 },
  },
]);
