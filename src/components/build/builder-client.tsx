"use client";

import { Check, Copy, CopyPlus, Eye, EyeOff, FilePlus2, LoaderCircle, Pencil, Trash2 } from "lucide-react";
import clsx from "clsx";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { CATEGORY_BY_KEY } from "@/lib/domain/categories";
import type { CategoryKey } from "@/lib/domain/enums";
import type { AnyProduct } from "@/lib/domain/product";
import type { BuildView, UseCase } from "@/lib/server/builds";
import { evaluateBuild } from "@/lib/compat";
import { StatusBadge } from "@/components/ui";
import { BuildPartsTable, type TableItem } from "./parts-table";
import { PartPicker } from "./part-picker";
import { AiPanel, CompatReport, MemoryPanel, MissingParts, PciePanel, PowerPanel, SummaryPanel } from "./report";

const USE_CASE_OPTIONS: Array<[UseCase, string]> = [
  ["general", "General purpose"],
  ["ai", "AI / accelerated compute"],
  ["homelab", "Homelab"],
  ["workstation", "Workstation"],
  ["storage", "Storage server"],
  ["virtualization", "Virtualisation host"],
];

type PickerState = { category: CategoryKey; replace?: TableItem } | null;

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { ...init, headers: { "content-type": "application/json", ...init?.headers } });
  if (res.status === 204) return undefined as T;
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(body?.error?.message ?? `Request failed (HTTP ${res.status})`);
  return body as T;
}

const EMPTY_EVAL = evaluateBuild({ items: [], inputVoltage: 230 });

/**
 * The interactive builder. All state changes go through the REST API, which
 * persists the build and returns it re-evaluated by the compatibility engine;
 * this component only renders what the server returns.
 */
export function BuilderClient({ initialBuild }: { initialBuild: BuildView | null }) {
  const router = useRouter();
  const [build, setBuild] = useState<BuildView | null>(initialBuild);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [picker, setPicker] = useState<PickerState>(null);
  const [editingName, setEditingName] = useState(false);
  const [copied, setCopied] = useState(false);

  const evaluation = build?.evaluation ?? EMPTY_EVAL;
  const buildId = build?.id;

  // Remember the open build so "Add to build" elsewhere on the site targets it.
  useEffect(() => {
    if (!buildId) return;
    fetch("/api/builder/active", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ buildId }) }).catch(() => {});
  }, [buildId]);
  const names = useMemo(() => Object.fromEntries((build?.items ?? []).map((i) => [i.id, `${i.quantity > 1 ? `${i.quantity}× ` : ""}${i.product.name}`])), [build]);

  const run = useCallback(async (fn: () => Promise<BuildView | null>) => {
    setBusy(true);
    setError(null);
    try {
      const next = await fn();
      if (next) setBuild(next);
      return next;
    } catch (e) {
      setError((e as Error).message);
      return null;
    } finally {
      setBusy(false);
    }
  }, []);

  const ensureBuild = useCallback(async (): Promise<BuildView> => {
    if (build) return build;
    const { build: created } = await api<{ build: BuildView }>("/api/builds", { method: "POST", body: "{}" });
    window.history.replaceState(null, "", `/builder/${created.id}`);
    return created;
  }, [build]);

  const onPick = async (product: AnyProduct) => {
    const target = picker;
    setPicker(null);
    if (!target) return;
    await run(async () => {
      if (target.replace && build) {
        return (await api<{ build: BuildView }>(`/api/builds/${build.id}/items/${target.replace.id}`, { method: "PATCH", body: JSON.stringify({ productId: product.id }) })).build;
      }
      const b = await ensureBuild();
      return (await api<{ build: BuildView }>(`/api/builds/${b.id}/items`, { method: "POST", body: JSON.stringify({ productId: product.id, quantity: 1 }) })).build;
    });
  };

  /** Settings changes are shown immediately and reverted if the server rejects them. */
  const patch = async (body: Partial<Pick<BuildView, "name" | "useCase" | "visibility" | "inputVoltage" | "aiMode">>) => {
    const previous = build;
    if (previous) setBuild({ ...previous, ...body });
    const result = await run(async () => {
      const b = previous ?? (await ensureBuild());
      return (await api<{ build: BuildView }>(`/api/builds/${b.id}`, { method: "PATCH", body: JSON.stringify(body) })).build;
    });
    if (!result && previous) setBuild(previous);
  };

  const actions = {
    busy,
    onChoose: (category: CategoryKey) => setPicker({ category }),
    onReplace: (item: TableItem) => setPicker({ category: item.product.category, replace: item }),
    onQuantity: (item: TableItem, quantity: number) =>
      run(async () => (await api<{ build: BuildView }>(`/api/builds/${build!.id}/items/${item.id}`, { method: "PATCH", body: JSON.stringify({ quantity }) })).build),
    onRemove: (item: TableItem) => run(async () => (await api<{ build: BuildView }>(`/api/builds/${build!.id}/items/${item.id}`, { method: "DELETE" })).build),
  };

  const shareUrl = build ? `${typeof window === "undefined" ? "" : window.location.origin}/builds/${build.id}` : "";

  const copyLink = async () => {
    if (!build) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setError(`Copy failed — the share link is ${shareUrl}`);
    }
  };

  const newBuild = () =>
    run(async () => {
      const { build: created } = await api<{ build: BuildView }>("/api/builds", { method: "POST", body: "{}" });
      router.push(`/builder/${created.id}`);
      return created;
    });

  const clone = () =>
    run(async () => {
      const { build: created } = await api<{ build: BuildView }>(`/api/builds/${build!.id}/clone`, { method: "POST" });
      router.push(`/builder/${created.id}`);
      return created;
    });

  const remove = async () => {
    if (!build || !window.confirm(`Delete “${build.name}”? This cannot be undone.`)) return;
    setBusy(true);
    try {
      await api(`/api/builds/${build.id}`, { method: "DELETE" });
      setBuild(null);
      router.push("/builds");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const items = build?.items ?? [];
  const hasParts = items.length > 0;
  const pickerTitle = picker ? (picker.replace ? `Replace ${picker.replace.product.name}` : `Choose ${CATEGORY_BY_KEY[picker.category].singular.toLowerCase()}`) : "";

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="text-xs text-muted mb-1.5">Server builder</div>
          {editingName && build ? (
            <form
              className="flex items-center gap-2 max-w-xl"
              onSubmit={(e) => {
                e.preventDefault();
                const v = new FormData(e.currentTarget).get("name");
                setEditingName(false);
                if (typeof v === "string" && v.trim() && v !== build.name) patch({ name: v });
              }}
            >
              <input name="name" className="input text-lg font-semibold h-10" defaultValue={build.name} maxLength={120} autoFocus aria-label="Build name" />
              <button className="btn btn-primary" type="submit">Save</button>
              <button className="btn btn-ghost" type="button" onClick={() => setEditingName(false)}>Cancel</button>
            </form>
          ) : (
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-tight truncate">{build?.name ?? "New build"}</h1>
              {build && (
                <button type="button" className="btn btn-ghost btn-sm btn-icon" onClick={() => setEditingName(true)} aria-label="Rename build" title="Rename">
                  <Pencil className="size-3.5" />
                </button>
              )}
              {hasParts && <StatusBadge status={evaluation.status} />}
              {busy && <LoaderCircle className="size-4 animate-spin text-muted" aria-label="Saving" />}
            </div>
          )}
          {build ? (
            <p className="mt-1 text-xs text-muted">
              {build.visibility === "PUBLIC" ? "Public — listed on the Builds page" : "Unlisted — visible to anyone with the link"} · Saved automatically ·{" "}
              <Link className="link" href={`/builds/${build.id}`}>View share page</Link>
            </p>
          ) : (
            <p className="mt-1 text-xs text-muted">Choose a part to start. The build is saved automatically and can be shared by link.</p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {build && (
            <>
              <button type="button" className="btn" onClick={copyLink} disabled={busy}>
                {copied ? <Check className="size-3.5 text-ok" /> : <Copy className="size-3.5" />}
                {copied ? "Link copied" : "Copy share link"}
              </button>
              <button type="button" className="btn" onClick={() => patch({ visibility: build.visibility === "PUBLIC" ? "UNLISTED" : "PUBLIC" })} disabled={busy} title="Public builds are listed on the Builds page">
                {build.visibility === "PUBLIC" ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                {build.visibility === "PUBLIC" ? "Make unlisted" : "Publish"}
              </button>
              <button type="button" className="btn" onClick={clone} disabled={busy}>
                <CopyPlus className="size-3.5" /> Duplicate
              </button>
            </>
          )}
          <button type="button" className="btn" onClick={newBuild} disabled={busy}>
            <FilePlus2 className="size-3.5" /> New build
          </button>
          {build && (
            <button type="button" className="btn btn-danger btn-icon" onClick={remove} disabled={busy} aria-label="Delete build" title="Delete build">
              <Trash2 className="size-3.5" />
            </button>
          )}
        </div>
      </div>

      {error && (
        <div role="alert" className="flex items-start justify-between gap-3 rounded-md border border-bad/40 bg-bad-soft px-3 py-2 text-sm text-bad">
          <span>{error}</span>
          <button type="button" className="text-xs underline" onClick={() => setError(null)}>Dismiss</button>
        </div>
      )}

      {/* Settings */}
      <div className="card flex flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3">
        <label className="flex items-center gap-2 text-[13px]">
          <span className="text-muted">Use case</span>
          <select className="select h-8 w-auto" value={build?.useCase ?? "general"} disabled={busy} onChange={(e) => patch({ useCase: e.target.value as UseCase })}>
            {USE_CASE_OPTIONS.map(([v, l]) => (
              <option key={v} value={v}>{l}</option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 text-[13px]">
          <span className="text-muted">Facility input</span>
          <select className="select h-8 w-auto" value={build?.inputVoltage ?? 230} disabled={busy} onChange={(e) => patch({ inputVoltage: Number(e.target.value) })}>
            <option value={120}>120 V (low line)</option>
            <option value={208}>208 V</option>
            <option value={230}>230 V</option>
          </select>
        </label>
        <label className="flex items-center gap-2 text-[13px] cursor-pointer select-none">
          <input type="checkbox" className="size-4 accent-[var(--accent)]" checked={build?.aiMode ?? false} disabled={busy} onChange={(e) => patch({ aiMode: e.target.checked })} />
          <span>AI infrastructure mode</span>
        </label>
        <span className="text-xs text-faint ml-auto">Server PSUs are derated at 120 V; checks update instantly.</span>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-6">
          <BuildPartsTable items={items} itemStatus={evaluation.itemStatus} actions={actions} missing={evaluation.missing.map((m) => m.category)} />
          {hasParts && <CompatReport evaluation={evaluation} names={names} />}
          {hasParts && build?.aiMode && <AiPanel evaluation={evaluation} />}
          {hasParts && <PciePanel evaluation={evaluation} />}
          {hasParts && <MemoryPanel evaluation={evaluation} />}
          {hasParts && <PowerPanel evaluation={evaluation} inputVoltage={build?.inputVoltage ?? 230} />}
        </div>
        <aside className="space-y-4 xl:sticky xl:top-20 self-start" aria-label="Summary">
          <SummaryPanel evaluation={evaluation} totals={build?.totals ?? { priceUsd: 0, pricedLines: 0, unpricedLines: 0, sampleOnly: false }} />
          {hasParts && <MissingParts evaluation={evaluation} />}
          {!hasParts && (
            <div className="card p-4 text-[13px] text-muted space-y-2">
              <div className="font-medium text-fg">How checking works</div>
              <p>Every change is evaluated by a rule engine covering sockets and BIOS support, memory type and population, PCIe slots and lanes, physical fit, power, storage connectivity, cooling and networking.</p>
              <p>
                Or start from a <Link href="/builds" className="link">featured build</Link>.
              </p>
            </div>
          )}
        </aside>
      </div>

      {picker && (
        <PartPicker
          key={`${picker.category}-${picker.replace?.id ?? "add"}`}
          category={picker.category}
          buildId={build?.id ?? null}
          replaceItemId={picker.replace?.id}
          hasParts={hasParts}
          title={pickerTitle}
          busy={busy}
          onPick={onPick}
          onClose={() => setPicker(null)}
        />
      )}
      <span className={clsx("sr-only")} aria-live="polite">{busy ? "Saving…" : ""}</span>
    </div>
  );
}
