"use client";

import { LoaderCircle, Plus } from "lucide-react";
import clsx from "clsx";
import { useRouter } from "next/navigation";
import { useState } from "react";

/** Adds a product to the browser's active build (creating one if needed) and opens the builder. */
export function AddToBuildButton({ productId, size = "sm", label = "Add" }: { productId: string; size?: "sm" | "md"; label?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <span className="inline-flex flex-col items-end">
      <button
        type="button"
        className={clsx("btn btn-primary", size === "sm" && "btn-sm")}
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError(null);
          try {
            const res = await fetch("/api/builder/items", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ productId, quantity: 1 }),
            });
            const body = await res.json().catch(() => null);
            if (!res.ok) throw new Error(body?.error?.message ?? `HTTP ${res.status}`);
            router.push(`/builder/${body.build.id}`);
          } catch (e) {
            setError((e as Error).message);
            setBusy(false);
          }
        }}
      >
        {busy ? <LoaderCircle className="size-3.5 animate-spin" /> : <Plus className="size-3.5" />}
        {label}
      </button>
      {error && <span role="alert" className="mt-1 text-[11px] text-bad max-w-48 text-right">{error}</span>}
    </span>
  );
}
