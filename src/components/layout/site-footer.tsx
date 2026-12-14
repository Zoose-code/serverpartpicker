import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-line">
      <div className="mx-auto max-w-[1400px] px-4 sm:px-6 py-8 grid gap-6 sm:grid-cols-[1fr_auto] text-xs text-muted">
        <div className="space-y-1.5 max-w-2xl">
          <p>
            <span className="text-fg font-medium">Pricing:</span> prices marked <span className="text-info">Sample</span> are illustrative values for
            demonstrating the interface, not live retailer quotes. Connect a price provider to show real prices.
          </p>
          <p>
            <span className="text-fg font-medium">Specifications</span> are compiled from manufacturer documentation; each product lists its sources and
            verification status. Unknown values are left blank and reported as warnings, never guessed.
          </p>
        </div>
        <nav className="flex gap-4 sm:flex-col sm:gap-1.5 sm:text-right" aria-label="Footer">
          <Link className="hover:text-fg" href="/docs">Documentation</Link>
          <Link className="hover:text-fg" href="/docs#rules">Compatibility rules</Link>
          <Link className="hover:text-fg" href="/docs#data">Data policy</Link>
          <Link className="hover:text-fg" href="/docs#api">API</Link>
        </nav>
      </div>
    </footer>
  );
}
