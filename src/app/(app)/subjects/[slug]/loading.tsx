export default function SubjectWorkspaceLoading() {
  return (
    <div className="space-y-5" aria-live="polite">
      <span className="sr-only">Loading subject workspace...</span>
      <div className="h-10 w-2/3 animate-pulse rounded bg-muted" />
      <div className="h-11 animate-pulse rounded bg-muted" />
      <div className="h-72 animate-pulse rounded-xl bg-muted" />
    </div>
  );
}
