"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { fmtUsd } from "@/lib/format";

interface Result {
  id: string;
  name: string;
  categoryLabel: string;
  href: string;
  price: { amountUsd: number; isSample: boolean } | null;
}

/** Header search: live results from /api/search, Enter opens the full search page. */
export function GlobalSearch() {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Result[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const listId = useId();
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) {
      setResults([]);
      return;
    }
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(term)}`, { signal: ctrl.signal })
        .then((r) => (r.ok ? r.json() : { results: [] }))
        .then((d: { results: Result[] }) => {
          setResults(d.results);
          setActive(-1);
        })
        .catch(() => {});
    }, 150);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [q]);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  const go = (href: string) => {
    setOpen(false);
    setQ("");
    router.push(href);
  };

  return (
    <div ref={boxRef} className="relative w-full max-w-sm">
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          if (active >= 0 && results[active]) go(results[active].href);
          else if (q.trim()) go(`/search?q=${encodeURIComponent(q.trim())}`);
        }}
      >
        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-faint pointer-events-none" />
        <input
          className="input pl-8 h-8"
          placeholder="Search parts — e.g. 9654, RDIMM 64GB, H100"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActive((a) => Math.min(results.length - 1, a + 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((a) => Math.max(-1, a - 1));
            } else if (e.key === "Escape") setOpen(false);
          }}
          role="combobox"
          aria-expanded={open && results.length > 0}
          aria-controls={listId}
          aria-label="Search parts"
        />
      </form>
      {open && results.length > 0 && (
        <ul id={listId} role="listbox" className="absolute z-50 mt-1 w-full max-h-96 overflow-auto panel shadow-[var(--shadow)] py-1 fade-in">
          {results.map((r, i) => (
            <li key={r.id} role="option" aria-selected={i === active}>
              <Link
                href={r.href}
                onClick={() => go(r.href)}
                className={`flex items-center justify-between gap-3 px-3 py-2 text-[13px] ${i === active ? "bg-raised" : "hover:bg-raised"}`}
              >
                <span className="min-w-0">
                  <span className="block truncate">{r.name}</span>
                  <span className="block text-[11px] text-faint">{r.categoryLabel}</span>
                </span>
                {r.price && (
                  <span className="num text-xs text-muted shrink-0">
                    {fmtUsd(r.price.amountUsd)}
                    {r.price.isSample && <span className="text-info"> · sample</span>}
                  </span>
                )}
              </Link>
            </li>
          ))}
          <li>
            <Link href={`/search?q=${encodeURIComponent(q.trim())}`} onClick={() => setOpen(false)} className="block px-3 py-2 text-xs text-accent hover:bg-raised">
              All results for “{q.trim()}”
            </Link>
          </li>
        </ul>
      )}
    </div>
  );
}
