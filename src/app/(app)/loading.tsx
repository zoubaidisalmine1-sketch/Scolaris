export default function Loading() {
  return (
    <div role="status" aria-live="polite" aria-label="Chargement de la page" className="space-y-6">
      <span className="sr-only">Chargement de la page…</span>
      <div className="flex items-start justify-between gap-4">
        <div className="w-full max-w-md space-y-3">
          <div className="h-8 w-2/3 animate-pulse rounded-lg bg-muted" />
          <div className="h-4 w-full animate-pulse rounded bg-muted/70" />
        </div>
        <div className="hidden h-10 w-36 animate-pulse rounded-xl bg-muted sm:block" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="h-28 animate-pulse rounded-2xl border bg-card" />
        ))}
      </div>
      <div className="h-64 animate-pulse rounded-2xl border bg-card" />
    </div>
  );
}
