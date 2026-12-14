import { CircleCheck, CircleX, Info, TriangleAlert } from "lucide-react";
import clsx from "clsx";
import type { CompatStatus, Severity } from "@/lib/compat/types";
import { AVAILABILITY_LABELS, SPEC_STATUS_LABELS } from "@/lib/domain/categories";
import type { PriceInfo, SpecStatus } from "@/lib/domain/product";
import { fmtUsd } from "@/lib/format";

export const STATUS_META: Record<CompatStatus, { label: string; badge: string; text: string; soft: string }> = {
  compatible: { label: "Compatible", badge: "badge-ok", text: "text-ok", soft: "bg-ok-soft" },
  warning: { label: "Warnings", badge: "badge-warn", text: "text-warn", soft: "bg-warn-soft" },
  incompatible: { label: "Incompatible", badge: "badge-bad", text: "text-bad", soft: "bg-bad-soft" },
};

export function SeverityIcon({ severity, className }: { severity: Severity | "note"; className?: string }) {
  const cls = clsx("shrink-0", className ?? "size-4");
  if (severity === "pass") return <CircleCheck className={clsx(cls, "text-ok")} aria-label="Passed" />;
  if (severity === "warn") return <TriangleAlert className={clsx(cls, "text-warn")} aria-label="Warning" />;
  if (severity === "fail") return <CircleX className={clsx(cls, "text-bad")} aria-label="Incompatible" />;
  return <Info className={clsx(cls, "text-info")} aria-label="Note" />;
}

const STATUS_SEVERITY: Record<CompatStatus, Severity> = { compatible: "pass", warning: "warn", incompatible: "fail" };

export function StatusBadge({ status, label, className }: { status: CompatStatus; label?: string; className?: string }) {
  const m = STATUS_META[status];
  return (
    <span className={clsx("badge", m.badge, className)}>
      <SeverityIcon severity={STATUS_SEVERITY[status]} className="size-3" />
      {label ?? m.label}
    </span>
  );
}

export function SampleBadge({ className }: { className?: string }) {
  return (
    <span
      className={clsx("badge badge-info", className)}
      title="Illustrative sample price, not a live retailer quote. See Docs → Pricing."
    >
      Sample
    </span>
  );
}

export function PriceTag({ price, quantity = 1, compact = false }: { price: PriceInfo | null; quantity?: number; compact?: boolean }) {
  if (!price) return <span className="text-faint text-xs">No price</span>;
  const total = price.amountUsd * quantity;
  return (
    <span className="inline-flex flex-col items-end gap-0.5">
      <span className="num font-medium">{fmtUsd(total)}</span>
      {!compact && (
        <span className="flex items-center gap-1">
          {price.isSample ? (
            <SampleBadge />
          ) : price.url ? (
            <a className="link text-[11px]" href={price.url} target="_blank" rel="noreferrer noopener">
              {price.retailer}
            </a>
          ) : (
            <span className="text-[11px] text-faint">{price.retailer}</span>
          )}
          {quantity > 1 && <span className="text-[11px] text-faint num">{fmtUsd(price.amountUsd)} ea</span>}
        </span>
      )}
    </span>
  );
}

export function AvailabilityText({ value }: { value: string }) {
  const tone = value === "IN_STOCK" ? "text-ok" : value === "OUT_OF_STOCK" || value === "DISCONTINUED" ? "text-bad" : "text-muted";
  return <span className={clsx("text-xs", tone)}>{AVAILABILITY_LABELS[value] ?? value}</span>;
}

export function SpecStatusBadge({ status }: { status: SpecStatus }) {
  const m = SPEC_STATUS_LABELS[status];
  const cls = status === "CROSS_CHECKED" ? "badge-ok" : status === "INCOMPLETE" ? "badge-warn" : "";
  return (
    <span className={clsx("badge", cls)} title={m.description}>
      {m.label}
    </span>
  );
}

export function Stat({ label, value, sub, tone }: { label: string; value: React.ReactNode; sub?: React.ReactNode; tone?: "ok" | "warn" | "bad" }) {
  return (
    <div className="min-w-0">
      <div className="label">{label}</div>
      <div className={clsx("mt-1 text-[15px] font-semibold num truncate", tone === "ok" && "text-ok", tone === "warn" && "text-warn", tone === "bad" && "text-bad")}>{value}</div>
      {sub && <div className="mt-0.5 text-xs text-muted truncate" title={typeof sub === "string" ? sub : undefined}>{sub}</div>}
    </div>
  );
}

export function Meter({ value, max, tone = "accent", label }: { value: number; max: number; tone?: "accent" | "ok" | "warn" | "bad"; label?: string }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  const color = { accent: "bg-accent", ok: "bg-ok", warn: "bg-warn", bad: "bg-bad" }[tone];
  return (
    <div className="h-1.5 w-full rounded-full bg-raised overflow-hidden" role="meter" aria-valuenow={value} aria-valuemin={0} aria-valuemax={max} aria-label={label}>
      <div className={clsx("h-full rounded-full transition-[width] duration-300", color)} style={{ width: `${pct}%` }} />
    </div>
  );
}

export function SectionTitle({ title, children, id }: { title: string; children?: React.ReactNode; id?: string }) {
  return (
    <div className="flex items-end justify-between gap-4 mb-3" id={id}>
      <h2 className="text-[15px] font-semibold tracking-tight">{title}</h2>
      {children}
    </div>
  );
}

export function EmptyState({ title, children, action }: { title: string; children?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="card px-6 py-10 text-center">
      <div className="font-medium">{title}</div>
      {children && <div className="mt-1.5 text-sm text-muted max-w-md mx-auto">{children}</div>}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={clsx("skeleton", className)} />;
}

export function PageHeader({ title, subtitle, children, eyebrow }: { title: string; subtitle?: React.ReactNode; children?: React.ReactNode; eyebrow?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
      <div className="min-w-0">
        {eyebrow && <div className="mb-1.5 text-xs text-muted">{eyebrow}</div>}
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {subtitle && <p className="mt-1.5 text-sm text-muted max-w-3xl">{subtitle}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}
