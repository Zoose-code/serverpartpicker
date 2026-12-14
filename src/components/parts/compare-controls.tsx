"use client";

import { GitCompare, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { MAX_COMPARE, useCompare } from "./compare-store";

export function CompareCheckbox({ category, slug, name }: { category: string; slug: string; name: string }) {
  const { selection, toggle } = useCompare();
  const [msg, setMsg] = useState<string | null>(null);
  const checked = selection.category === category && selection.slugs.includes(slug);
  return (
    <label className="inline-flex items-center cursor-pointer" title={msg ?? "Add to comparison"}>
      <input
        type="checkbox"
        className="size-4 accent-[var(--accent)]"
        checked={checked}
        aria-label={`Compare ${name}`}
        onChange={() => {
          const err = toggle(category, slug);
          setMsg(err);
          if (err) window.alert(err);
        }}
      />
    </label>
  );
}

export function CompareButton({ category, slug }: { category: string; slug: string }) {
  const { selection, toggle } = useCompare();
  const checked = selection.category === category && selection.slugs.includes(slug);
  return (
    <button
      type="button"
      className="btn"
      onClick={() => {
        const err = toggle(category, slug);
        if (err) window.alert(err);
      }}
    >
      <GitCompare className="size-3.5" />
      {checked ? "Remove from comparison" : "Compare"}
    </button>
  );
}

/** Floating bar showing the current comparison selection. */
export function CompareTray({ categoryLabels }: { categoryLabels: Record<string, string> }) {
  const { selection, clear } = useCompare();
  if (!selection.category || selection.slugs.length === 0) return null;
  const href = `/compare?ids=${selection.slugs.map(encodeURIComponent).join(",")}`;
  return (
    <div className="fixed bottom-4 left-1/2 z-40 -translate-x-1/2 panel shadow-[var(--shadow)] flex items-center gap-3 px-3 py-2 fade-in">
      <span className="text-[13px]">
        <span className="font-medium num">{selection.slugs.length}</span>
        <span className="text-muted"> / {MAX_COMPARE} {categoryLabels[selection.category] ?? "products"} selected</span>
      </span>
      <Link href={href} className={`btn btn-primary btn-sm ${selection.slugs.length < 2 ? "pointer-events-none opacity-50" : ""}`} aria-disabled={selection.slugs.length < 2}>
        <GitCompare className="size-3.5" /> Compare
      </Link>
      <button type="button" className="btn btn-ghost btn-sm btn-icon" onClick={clear} aria-label="Clear comparison">
        <X className="size-3.5" />
      </button>
    </div>
  );
}
