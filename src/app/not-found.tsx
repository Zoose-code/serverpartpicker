import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-lg py-16 text-center">
      <div className="text-sm text-muted">404</div>
      <h1 className="mt-2 text-2xl font-semibold">Not found</h1>
      <p className="mt-2 text-sm text-muted">The page, product or build you were looking for does not exist or was deleted.</p>
      <div className="mt-6 flex justify-center gap-3">
        <Link href="/parts" className="btn">Browse parts</Link>
        <Link href="/builder" className="btn btn-primary">Open the builder</Link>
      </div>
    </div>
  );
}
