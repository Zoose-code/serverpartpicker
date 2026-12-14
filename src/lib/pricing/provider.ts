/**
 * Price provider integration interface.
 *
 * ServerPartPicker ships without access to a live retailer API. Prices in the
 * seeded database come from the "sample" provider and are always flagged
 * isSample = true; the UI labels them "Sample price". To use real prices,
 * implement PriceProvider for a retailer/distributor API (or use the CSV feed
 * provider with prices you have collected) and run `npm run prices:sync`.
 */
export type OfferAvailability = "IN_STOCK" | "LIMITED" | "BACKORDER" | "OUT_OF_STOCK" | "DISCONTINUED" | "UNKNOWN";

export interface PricedProductRef {
  slug: string;
  manufacturer: string;
  model: string;
  partNumber: string | null;
}

export interface PriceQuote {
  slug: string;
  retailer: { slug: string; name: string; website: string | null };
  priceUsd: number;
  url: string | null;
  availability: OfferAvailability;
}

export interface PriceProvider {
  /** Stored in Offer.source. */
  id: string;
  name: string;
  /** Sample providers' offers are stored with isSample = true and labelled in the UI. */
  isSample: boolean;
  quote(products: PricedProductRef[]): Promise<PriceQuote[]>;
}
