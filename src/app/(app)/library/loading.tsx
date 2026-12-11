export default function LibraryLoading() {
  return (
    <div className="space-y-6" aria-live="polite">
      <span className="sr-only">Loading your library...</span>
      <div className="space-y-2" aria-hidden="true">
        <div className="h-9 w-48 animate-pulse rounded bg-muted" />
        <div className="h-4 w-72 max-w-full animate-pulse rounded bg-muted" />
      </div>
      <div className="h-64 animate-pulse rounded-xl bg-muted" aria-hidden />
    </div>
  );
}
