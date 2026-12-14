import Link from "next/link";
import { Suspense } from "react";
import { NAV_LINK_CLASS, NAV_LINKS } from "./nav-items";
import { GlobalSearch } from "./global-search";
import { MobileMenu } from "./mobile-menu";
import { NavLinks } from "./nav-links";
import { ThemeToggle } from "./theme-toggle";

export function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2 shrink-0" aria-label="ServerPartPicker home">
      <svg viewBox="0 0 24 24" className="size-6 text-accent" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
        <rect x="3" y="4" width="18" height="5" rx="1" />
        <rect x="3" y="11" width="18" height="5" rx="1" />
        <path d="M6.5 6.5h.01M6.5 13.5h.01M14 6.5h4M14 13.5h4M8 19h8" strokeLinecap="round" />
      </svg>
      <span className="font-semibold tracking-tight text-[15px]">
        Server<span className="text-accent">Part</span>Picker
      </span>
    </Link>
  );
}

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-[color-mix(in_srgb,var(--bg)_88%,transparent)] backdrop-blur">
      <div className="relative mx-auto flex h-14 max-w-[1400px] items-center gap-4 px-4 sm:px-6">
        <Logo />
        {/* The active-link highlight reads the URL, so it streams in; the fallback is the same links without highlighting. */}
        <Suspense
          fallback={
            <nav className="hidden md:flex items-center gap-0.5" aria-label="Main">
              {NAV_LINKS.map((l) => (
                <Link key={l.href} href={l.href} className={`${NAV_LINK_CLASS} text-muted hover:text-fg hover:bg-raised`}>{l.label}</Link>
              ))}
            </nav>
          }
        >
          <NavLinks className="hidden md:flex items-center gap-0.5" />
        </Suspense>
        <div className="ml-auto flex flex-1 items-center justify-end gap-2">
          <div className="hidden sm:block w-full max-w-sm">
            <GlobalSearch />
          </div>
          <ThemeToggle />
          <MobileMenu />
        </div>
      </div>
    </header>
  );
}
