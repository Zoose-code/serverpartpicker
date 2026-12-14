"use client";

import { Minus, Plus, Repeat, Trash2 } from "lucide-react";
import clsx from "clsx";
import Link from "next/link";
import { keySpecs } from "@/lib/catalog/columns";
import type { CompatStatus } from "@/lib/compat/types";
import { CATEGORIES, type CategoryMeta } from "@/lib/domain/categories";
import type { CategoryKey } from "@/lib/domain/enums";
import type { AnyProduct } from "@/lib/domain/product";
import { GlyphFrame } from "@/components/product-glyph";
import { PriceTag, SeverityIcon } from "@/components/ui";

export interface TableItem {
  id: string;
  quantity: number;
  product: AnyProduct;
}

interface Props {
  items: TableItem[];
  itemStatus: Record<string, CompatStatus>;
  /** Present when the build is editable. */
  actions?: {
    busy: boolean;
    onChoose: (category: CategoryKey) => void;
    onReplace: (item: TableItem) => void;
    onQuantity: (item: TableItem, quantity: number) => void;
    onRemove: (item: TableItem) => void;
  };
  /** Categories hidden when empty in read-only mode. */
  hideEmpty?: boolean;
  /** Categories the engine reports as still needed (highlighted). */
  missing?: CategoryKey[];
}

const STATUS_SEV = { compatible: "pass", warning: "warn", incompatible: "fail" } as const;


function ItemRow({ item, status, meta, actions }: { item: TableItem; status?: CompatStatus; meta: CategoryMeta; actions?: Props["actions"] }) {
  const p = item.product;
  return (
    <tr className="fade-in">
      <td className="w-px hidden sm:table-cell">
        <GlyphFrame category={p.category} size="sm" imageUrl={p.imageUrl} alt={p.name} />
      </td>
      <td className="min-w-[150px] sm:min-w-[240px]">
        <Link href={`/parts/${meta.slug}/${p.slug}`} className="font-medium hover:text-accent">
          {p.name}
        </Link>
        <div className="mt-0.5 text-xs text-muted">{keySpecs(p)}</div>
      </td>
      <td className="w-px">
        {status && (
          <span title={status === "compatible" ? "No issues involving this part" : status === "warning" ? "Has warnings — see report" : "Has incompatibilities — see report"}>
            <SeverityIcon severity={STATUS_SEV[status]} />
          </span>
        )}
      </td>
      <td className="w-px">
        {actions && meta.maxQuantity > 1 ? (
          <div className="flex items-center gap-1" role="group" aria-label={`Quantity of ${p.name}`}>
            <button type="button" className="btn btn-sm btn-icon" disabled={actions.busy} aria-label="Decrease quantity" onClick={() => actions.onQuantity(item, item.quantity - 1)}>
              <Minus className="size-3" />
            </button>
            <input
              key={item.quantity}
              className="input h-7 w-12 px-1 text-center num"
              type="number"
              min={0}
              max={meta.maxQuantity}
              defaultValue={item.quantity}
              aria-label="Quantity"
              disabled={actions.busy}
              onBlur={(e) => {
                const v = Number.parseInt(e.target.value, 10);
                if (Number.isFinite(v) && v !== item.quantity) actions.onQuantity(item, Math.max(0, Math.min(meta.maxQuantity, v)));
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") (e.target as HTMLInputElement).blur();
              }}
            />
            <button type="button" className="btn btn-sm btn-icon" disabled={actions.busy || item.quantity >= meta.maxQuantity} aria-label="Increase quantity" onClick={() => actions.onQuantity(item, item.quantity + 1)}>
              <Plus className="size-3" />
            </button>
          </div>
        ) : (
          <span className="num text-muted">×{item.quantity}</span>
        )}
      </td>
      <td className="w-px text-right whitespace-nowrap">
        <PriceTag price={p.price} quantity={item.quantity} />
      </td>
      {actions && (
        <td className="w-px">
          <div className="flex items-center gap-1 justify-end">
            <button type="button" className="btn btn-sm btn-ghost" disabled={actions.busy} onClick={() => actions.onReplace(item)} title="Replace with another part">
              <Repeat className="size-3.5" />
              <span className="hidden lg:inline">Replace</span>
            </button>
            <button type="button" className="btn btn-sm btn-ghost btn-danger btn-icon" disabled={actions.busy} onClick={() => actions.onRemove(item)} aria-label={`Remove ${p.name}`} title="Remove">
              <Trash2 className="size-3.5" />
            </button>
          </div>
        </td>
      )}
    </tr>
  );
}

export function BuildPartsTable({ items, itemStatus, actions, hideEmpty, missing = [] }: Props) {
  const cols = actions ? 6 : 5;
  return (
    <div className="card overflow-x-auto">
      <table className="tbl">
        <thead>
          <tr>
            <th colSpan={2}>Component</th>
            <th className="w-px" aria-label="Status" />
            <th className="w-px">Qty</th>
            <th className="w-px text-right">Price</th>
            {actions && <th className="w-px" aria-label="Actions" />}
          </tr>
        </thead>
        {CATEGORIES.map((meta) => {
          const rows = items.filter((i) => i.product.category === meta.key);
          if (!rows.length && hideEmpty) return null;
          const canAddMore = actions && (rows.length === 0 || meta.maxQuantity > 1 || meta.key === "cooler");
          return (
            <tbody key={meta.key}>
              <tr className="hover:bg-transparent!">
                <td colSpan={cols} className={clsx("bg-panel py-2!", rows.length === 0 && !actions && "text-faint")}>
                  <div className="flex items-center justify-between gap-3">
                    <span className="label text-muted">{meta.builderLabel}</span>
                    {canAddMore && (
                      <button type="button" className={clsx("btn btn-sm", rows.length > 0 ? "btn-ghost" : missing.includes(meta.key) || items.length === 0 && meta.essential ? "btn-primary" : "")} disabled={actions.busy} onClick={() => actions.onChoose(meta.key)}>
                        <Plus className="size-3.5" />
                        {rows.length === 0 ? `Choose ${meta.singular.toLowerCase()}` : `Add another`}
                      </button>
                    )}
                  </div>
                </td>
              </tr>
              {rows.map((item) => (
                <ItemRow key={item.id} item={item} status={itemStatus[item.id]} meta={meta} actions={actions} />
              ))}
            </tbody>
          );
        })}
      </table>
    </div>
  );
}
