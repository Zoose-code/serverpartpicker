import { readFile } from "node:fs/promises";
import type { OfferAvailability, PriceProvider, PriceQuote } from "./provider";

const AVAIL = new Set<OfferAvailability>(["IN_STOCK", "LIMITED", "BACKORDER", "OUT_OF_STOCK", "DISCONTINUED", "UNKNOWN"]);

/** Minimal CSV parser supporting quoted fields. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") { row.push(field); field = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field); field = "";
      if (row.some((c) => c.trim() !== "")) rows.push(row);
      row = [];
    } else field += ch;
  }
  row.push(field);
  if (row.some((c) => c.trim() !== "")) rows.push(row);
  return rows;
}

/**
 * Reads real prices you collected yourself from a CSV file:
 *   slug,retailer_slug,retailer_name,price_usd,url,availability
 * Rows for unknown slugs are reported and skipped by the sync script.
 */
export function csvPriceProvider(path: string): PriceProvider {
  return {
    id: "csv",
    name: `CSV price feed (${path})`,
    isSample: false,
    async quote() {
      const rows = parseCsv(await readFile(path, "utf8"));
      const [header, ...data] = rows;
      const col = (name: string) => header.findIndex((h) => h.trim().toLowerCase() === name);
      const idx = { slug: col("slug"), rs: col("retailer_slug"), rn: col("retailer_name"), price: col("price_usd"), url: col("url"), avail: col("availability") };
      if (idx.slug < 0 || idx.rs < 0 || idx.price < 0) throw new Error("CSV must have slug, retailer_slug and price_usd columns");
      const quotes: PriceQuote[] = [];
      for (const r of data) {
        const price = Number(r[idx.price]);
        if (!Number.isFinite(price) || price <= 0) continue;
        const availability = (r[idx.avail]?.trim().toUpperCase() ?? "UNKNOWN") as OfferAvailability;
        quotes.push({
          slug: r[idx.slug].trim(),
          retailer: { slug: r[idx.rs].trim(), name: (idx.rn >= 0 && r[idx.rn]?.trim()) || r[idx.rs].trim(), website: null },
          priceUsd: Math.round(price * 100) / 100,
          url: idx.url >= 0 && r[idx.url]?.trim() ? r[idx.url].trim() : null,
          availability: AVAIL.has(availability) ? availability : "UNKNOWN",
        });
      }
      return quotes;
    },
  };
}
