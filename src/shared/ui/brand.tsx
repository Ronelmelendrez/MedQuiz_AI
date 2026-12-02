import Link from "next/link";
import { Stethoscope } from "lucide-react";

import { cn } from "@/shared/lib/utils";

export function BrandMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm",
        className,
      )}
    >
      <Stethoscope className="h-4 w-4" />
    </span>
  );
}

export function BrandLink({ className }: { className?: string }) {
  return (
    <Link
      href="/dashboard"
      className={cn(
        "flex shrink-0 items-center gap-2.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className,
      )}
    >
      <BrandMark />
      <span className="font-heading text-lg font-semibold tracking-tight">
        MedQuiz <span className="text-primary">AI</span>
      </span>
    </Link>
  );
}
