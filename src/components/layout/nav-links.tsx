"use client";

import clsx from "clsx";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { NAV_LINK_CLASS, NAV_LINKS as LINKS } from "./nav-items";

export function NavLinks({ className, onNavigate }: { className?: string; onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav className={className} aria-label="Main">
      {LINKS.map((l) => {
        const active = l.match.some((m) => pathname === m || pathname.startsWith(`${m}/`));
        return (
          <Link
            key={l.href}
            href={l.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={clsx(
              NAV_LINK_CLASS,
              active ? "text-fg bg-raised" : "text-muted hover:text-fg hover:bg-raised",
            )}
          >
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
