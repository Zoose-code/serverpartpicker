import clsx from "clsx";
import type { CategoryKey } from "@/lib/domain/enums";

/**
 * Schematic line illustrations used instead of product photos (the catalogue
 * does not redistribute manufacturer imagery). When a product has an
 * imageUrl from an import, that image is shown instead.
 */
const PATHS: Record<CategoryKey, React.ReactNode> = {
  cpu: (
    <>
      <rect x="14" y="14" width="36" height="36" rx="3" />
      <rect x="22" y="22" width="20" height="20" rx="1.5" />
      {[20, 28, 36, 44].map((v) => (
        <g key={v}>
          <path d={`M${v} 8v6M${v} 50v6M8 ${v}h6M50 ${v}h6`} />
        </g>
      ))}
    </>
  ),
  motherboard: (
    <>
      <rect x="8" y="8" width="48" height="48" rx="2" />
      <rect x="14" y="14" width="14" height="14" rx="1" />
      <path d="M34 14v14M38 14v14M42 14v14M46 14v14M50 14v14" />
      <path d="M14 36h36M14 42h36M14 48h24" />
    </>
  ),
  memory: (
    <>
      <rect x="6" y="22" width="52" height="16" rx="1.5" />
      <path d="M12 26h6v8h-6zM21 26h6v8h-6zM30 26h6v8h-6zM39 26h6v8h-6zM48 26h5v8h-5z" />
      <path d="M8 38v4M14 38v4M20 38v4M26 38v4M38 38v4M44 38v4M50 38v4M56 38v4" />
    </>
  ),
  gpu: (
    <>
      <rect x="6" y="18" width="52" height="24" rx="2" />
      <circle cx="22" cy="30" r="7" />
      <circle cx="42" cy="30" r="7" />
      <path d="M12 42v5h22v-5M6 22H3v16h3" />
    </>
  ),
  storage: (
    <>
      <rect x="12" y="8" width="40" height="48" rx="3" />
      <circle cx="32" cy="28" r="11" />
      <circle cx="32" cy="28" r="2" />
      <path d="M38 44l6 6M18 50h8" />
    </>
  ),
  psu: (
    <>
      <rect x="8" y="14" width="48" height="36" rx="2" />
      <circle cx="26" cy="32" r="10" />
      <path d="M26 22v20M16 32h20M20 25l12 14M32 25L20 39" />
      <rect x="42" y="22" width="8" height="6" rx="1" />
      <path d="M44 36h4M44 40h4" />
    </>
  ),
  chassis: (
    <>
      <rect x="6" y="12" width="52" height="40" rx="2" />
      <path d="M6 22h52M6 32h52M6 42h52" />
      <path d="M11 17h3M11 27h3M11 37h3M11 47h3" />
      <path d="M46 17h6M46 27h6M46 37h6M46 47h6" />
    </>
  ),
  cooler: (
    <>
      <rect x="10" y="10" width="44" height="44" rx="3" />
      <circle cx="32" cy="32" r="16" />
      <circle cx="32" cy="32" r="3" />
      <path d="M32 29c0-6 5-10 9-9M35 32c6 0 10 5 9 9M32 35c0 6-5 10-9 9M29 32c-6 0-10-5-9-9" />
    </>
  ),
  network: (
    <>
      <rect x="6" y="18" width="40" height="24" rx="2" />
      <path d="M46 20h10v8H46M46 32h10v8H46" />
      <path d="M12 42v5h20v-5" />
      <rect x="14" y="24" width="12" height="10" rx="1" />
    </>
  ),
  accessory: (
    <>
      <rect x="8" y="20" width="40" height="20" rx="2" />
      <path d="M48 24h8M48 30h8M48 36h8" />
      <path d="M14 40v6h22v-6" />
      <rect x="14" y="25" width="10" height="10" rx="1" />
      <path d="M28 27h14M28 31h14M28 35h10" />
    </>
  ),
};

export function ProductGlyph({ category, className, imageUrl, alt }: { category: CategoryKey; className?: string; imageUrl?: string | null; alt?: string }) {
  if (imageUrl) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={imageUrl} alt={alt ?? ""} className={clsx("object-contain", className)} />;
  }
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={clsx("text-faint", className)}
      role="img"
      aria-label={alt ? `${alt} (schematic illustration)` : "Schematic illustration"}
    >
      {PATHS[category]}
    </svg>
  );
}

export function GlyphFrame({ category, size = "md", imageUrl, alt }: { category: CategoryKey; size?: "sm" | "md" | "lg"; imageUrl?: string | null; alt?: string }) {
  const box = { sm: "size-9 p-1.5", md: "size-12 p-2", lg: "size-40 p-6" }[size];
  return (
    <div className={clsx("shrink-0 rounded-md border border-line bg-panel grid place-items-center", box)}>
      <ProductGlyph category={category} className="size-full" imageUrl={imageUrl} alt={alt} />
    </div>
  );
}
