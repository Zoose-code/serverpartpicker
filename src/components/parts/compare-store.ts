"use client";

import { useSyncExternalStore } from "react";

/** Comparison selection kept in localStorage: up to 4 products of one category. */
export interface CompareSelection {
  category: string | null;
  slugs: string[];
}
const KEY = "spp-compare";
export const MAX_COMPARE = 4;
const EMPTY: CompareSelection = { category: null, slugs: [] };
let cache: { raw: string | null; value: CompareSelection } = { raw: null, value: EMPTY };
const listeners = new Set<() => void>();

function read(): CompareSelection {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {
    return EMPTY;
  }
  if (raw === cache.raw) return cache.value;
  let value = EMPTY;
  try {
    const v = raw ? JSON.parse(raw) : null;
    if (v && Array.isArray(v.slugs)) value = { category: typeof v.category === "string" ? v.category : null, slugs: v.slugs.filter((s: unknown) => typeof s === "string").slice(0, MAX_COMPARE) };
  } catch {
    value = EMPTY;
  }
  cache = { raw, value };
  return value;
}

function write(v: CompareSelection) {
  try {
    localStorage.setItem(KEY, JSON.stringify(v));
  } catch {
    /* ignore */
  }
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  const onStorage = (e: StorageEvent) => e.key === KEY && l();
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", onStorage);
  };
}

export function useCompare() {
  const sel = useSyncExternalStore(subscribe, read, () => EMPTY);
  return {
    selection: sel,
    toggle(category: string, slug: string): string | null {
      const cur = read();
      if (cur.category !== category) {
        write({ category, slugs: [slug] });
        return null;
      }
      if (cur.slugs.includes(slug)) {
        const slugs = cur.slugs.filter((s) => s !== slug);
        write({ category: slugs.length ? category : null, slugs });
        return null;
      }
      if (cur.slugs.length >= MAX_COMPARE) return `You can compare up to ${MAX_COMPARE} products.`;
      write({ category, slugs: [...cur.slugs, slug] });
      return null;
    },
    clear() {
      write(EMPTY);
    },
  };
}
