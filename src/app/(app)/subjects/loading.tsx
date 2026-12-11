export default function SubjectsLoading() {
  return (
    <div className="space-y-5" aria-live="polite">
      <span className="sr-only">Loading subjects...</span>
      <div className="h-9 w-48 animate-pulse rounded bg-muted" />
      <div className="h-16 animate-pulse rounded-xl bg-muted" />
      <div className="h-80 animate-pulse rounded-xl bg-muted" />
    </div>
  );
}
