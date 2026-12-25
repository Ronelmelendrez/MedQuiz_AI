import styles from "./progress-indicator.module.css";

export function ProgressIndicator({
  label,
  detail,
  className = "",
}: {
  label: string;
  detail?: string;
  className?: string;
}) {
  const accessibleLabel = detail ? `${label}: ${detail}` : label;

  return (
    <div className={`space-y-2 ${className}`}>
      <div role="status" aria-live="polite" aria-atomic="true">
        <p className="text-sm font-medium">{label}</p>
        {detail && (
          <p className="mt-0.5 text-xs text-muted-foreground">{detail}</p>
        )}
      </div>
      <div
        role="progressbar"
        aria-label={accessibleLabel}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuetext="In progress"
        className="h-2 overflow-hidden rounded-full bg-muted"
      >
        <div
          aria-hidden="true"
          className={`h-full w-1/3 rounded-full bg-primary ${styles.indicator}`}
        />
      </div>
    </div>
  );
}
