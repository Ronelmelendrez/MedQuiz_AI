import Image from "next/image";
import Link from "next/link";

import { cn } from "@/shared/lib/utils";

export function BrandMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "block h-8 w-8 shrink-0 overflow-hidden rounded-lg",
        className,
      )}
    >
      <Image
        src="/medical-study-essentials-emblem.svg"
        alt="MedQuiz AI logo"
        width={512}
        height={512}
        className="h-full w-full object-contain"
        unoptimized
      />
    </span>
  );
}

export function BrandLink({ className }: { className?: string }) {
  return (
    <Link
      href="/dashboard"
      aria-label="MedQuiz AI home"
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
