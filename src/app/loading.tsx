/** Shown instantly while a page loads, so a click never looks dead. */
export default function Loading() {
  return (
    <div className="space-y-4" aria-busy="true">
      <div className="h-8 w-56 animate-pulse rounded bg-ink-800" />
      <div className="h-4 w-96 max-w-full animate-pulse rounded bg-ink-800/70" />
      <div className="grid grid-cols-2 gap-3 pt-4 sm:grid-cols-3 lg:grid-cols-5">
        {Array.from({ length: 10 }, (_, i) => <div key={i} className="aspect-[3/4] animate-pulse rounded-xl bg-ink-800/60" />)}
      </div>
    </div>
  );
}
