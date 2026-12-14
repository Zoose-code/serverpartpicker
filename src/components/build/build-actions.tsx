"use client";

import { Check, Copy, CopyPlus, LoaderCircle, Pencil } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

/** Actions on the read-only build page: copy link, clone, or edit when this browser owns the build. */
export function BuildActions({ buildId, isOwner }: { buildId: string; isOwner: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        className="btn"
        onClick={async () => {
          const url = `${window.location.origin}/builds/${buildId}`;
          try {
            await navigator.clipboard.writeText(url);
            setCopied(true);
            setTimeout(() => setCopied(false), 1800);
          } catch {
            setError(`Copy failed — the link is ${url}`);
          }
        }}
      >
        {copied ? <Check className="size-3.5 text-ok" /> : <Copy className="size-3.5" />}
        {copied ? "Link copied" : "Copy link"}
      </button>
      {isOwner ? (
        <Link href={`/builder/${buildId}`} className="btn btn-primary">
          <Pencil className="size-3.5" /> Edit in builder
        </Link>
      ) : (
        <button
          type="button"
          className="btn btn-primary"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setError(null);
            try {
              const res = await fetch(`/api/builds/${buildId}/clone`, { method: "POST" });
              const body = await res.json().catch(() => null);
              if (!res.ok) throw new Error(body?.error?.message ?? `HTTP ${res.status}`);
              router.push(`/builder/${body.build.id}`);
            } catch (e) {
              setError((e as Error).message);
              setBusy(false);
            }
          }}
        >
          {busy ? <LoaderCircle className="size-3.5 animate-spin" /> : <CopyPlus className="size-3.5" />}
          Clone to edit
        </button>
      )}
      {error && <span role="alert" className="text-xs text-bad">{error}</span>}
    </div>
  );
}
