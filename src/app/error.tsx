"use client";

import { useEffect } from "react";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="mx-auto max-w-lg py-16 text-center">
      <h1 className="text-2xl font-semibold">Something went wrong</h1>
      <p className="mt-2 text-sm text-muted">
        The page could not be rendered. If the database is unavailable, check that PostgreSQL is running and DATABASE_URL is set.
      </p>
      {error.digest && <p className="mt-2 text-xs text-faint font-mono">Reference: {error.digest}</p>}
      <button type="button" className="btn btn-primary mt-6" onClick={reset}>
        Try again
      </button>
    </div>
  );
}
