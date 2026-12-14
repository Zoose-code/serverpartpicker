export function fmtUsd(n: number | null | undefined, opts: { cents?: boolean } = {}): string {
  if (n === null || n === undefined) return "—";
  return n.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: opts.cents ? 2 : 0,
    maximumFractionDigits: opts.cents ? 2 : 0,
  });
}

export function fmtNum(n: number | null | undefined, digits = 0): string {
  if (n === null || n === undefined) return "—";
  return n.toLocaleString("en-US", { maximumFractionDigits: digits, minimumFractionDigits: 0 });
}

/** Capacity in GB → "512 GB" / "1.5 TB". */
export function fmtGB(gb: number | null | undefined): string {
  if (gb === null || gb === undefined) return "—";
  if (gb >= 1024) return `${fmtNum(gb / 1024, 2)} TB`;
  return `${fmtNum(gb, 1)} GB`;
}

/** Drive capacity in decimal TB. */
export function fmtTB(tb: number | null | undefined): string {
  if (tb === null || tb === undefined) return "—";
  if (tb < 1) return `${fmtNum(tb * 1000)} GB`;
  return `${fmtNum(tb, 2)} TB`;
}

export function fmtGbps(gbps: number | null | undefined): string {
  if (gbps === null || gbps === undefined) return "—";
  if (gbps >= 1000) return `${fmtNum(gbps / 1000, 2)} Tb/s`;
  return `${fmtNum(gbps, 1)} Gb/s`;
}

export function fmtGBs(gbs: number | null | undefined): string {
  if (gbs === null || gbs === undefined) return "—";
  if (gbs >= 1000) return `${fmtNum(gbs / 1000, 2)} TB/s`;
  return `${fmtNum(gbs, 1)} GB/s`;
}

export function fmtW(w: number | null | undefined): string {
  if (w === null || w === undefined) return "—";
  return `${fmtNum(w)} W`;
}

export function fmtDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00Z` : iso);
  return d.toLocaleDateString("en-US", { year: "numeric", month: "short", timeZone: "UTC" });
}

export function fmtDateTime(iso: string): string {
  return new Date(iso).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }) + " UTC";
}

export const yesNo = (v: boolean | null | undefined) => (v === null || v === undefined ? "Unknown" : v ? "Yes" : "No");
export const orDash = (v: string | number | null | undefined) => (v === null || v === undefined || v === "" ? "—" : String(v));
export const plural = (n: number, word: string, pluralWord = `${word}s`) => `${n} ${n === 1 ? word : pluralWord}`;
