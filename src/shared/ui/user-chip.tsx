import { cn } from "@/shared/lib/utils";

export function UserChip({
  email,
  className,
  compact = false,
}: {
  email?: string | null;
  className?: string;
  compact?: boolean;
}) {
  const initial = email?.trim().charAt(0).toUpperCase() ?? "U";

  return (
    <div
      className={cn("flex min-w-0 items-center gap-2.5 px-3 py-1.5", className)}
    >
      <span
        aria-hidden="true"
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground"
      >
        {initial}
      </span>
      <p
        className={cn(
          "min-w-0 truncate text-sm font-medium",
          compact && "sr-only",
        )}
      >
        {email ?? "Signed in"}
      </p>
    </div>
  );
}
