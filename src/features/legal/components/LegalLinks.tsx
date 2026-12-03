import Link from "next/link";
import { cn } from "@/shared/lib/utils";

export function LegalLinks({ className }: { className?: string }) {
  return (
    <nav
      aria-label="Legal"
      className={cn("flex flex-wrap items-center gap-x-4 gap-y-2", className)}
    >
      <Link
        href="/privacy"
        className="underline-offset-4 hover:text-foreground hover:underline"
      >
        Privacy
      </Link>
      <Link
        href="/terms"
        className="underline-offset-4 hover:text-foreground hover:underline"
      >
        Terms
      </Link>
    </nav>
  );
}
