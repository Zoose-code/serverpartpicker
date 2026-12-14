"use client";

import { useRouter } from "next/navigation";
import { MAX_COMPARE } from "./compare-store";

/** Adds a product to the comparison shown on /compare (URL is the source of truth). */
export function CompareAddSelect({ current, options }: { current: string[]; options: Array<{ slug: string; name: string }> }) {
  const router = useRouter();
  if (current.length >= MAX_COMPARE) return <span className="text-xs text-muted">Maximum of {MAX_COMPARE} products</span>;
  return (
    <select
      className="select h-8 w-auto max-w-72"
      value=""
      aria-label="Add a product to the comparison"
      onChange={(e) => {
        if (!e.target.value) return;
        router.push(`/compare?ids=${[...current, e.target.value].map(encodeURIComponent).join(",")}`);
      }}
    >
      <option value="">Add a product…</option>
      {options
        .filter((o) => !current.includes(o.slug))
        .map((o) => (
          <option key={o.slug} value={o.slug}>{o.name}</option>
        ))}
    </select>
  );
}

export function CompareCategorySelect({ categories }: { categories: Array<{ key: string; label: string; first: string[] }> }) {
  const router = useRouter();
  return (
    <select
      className="select w-auto"
      defaultValue=""
      aria-label="Choose a category to compare"
      onChange={(e) => {
        const c = categories.find((x) => x.key === e.target.value);
        if (c) router.push(`/compare?ids=${c.first.map(encodeURIComponent).join(",")}`);
      }}
    >
      <option value="">Start with a category…</option>
      {categories.map((c) => (
        <option key={c.key} value={c.key}>{c.label}</option>
      ))}
    </select>
  );
}
