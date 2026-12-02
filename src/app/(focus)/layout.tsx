import Link from "next/link";
import { Button } from "@/shared/ui/button";
import { BrandLink } from "@/shared/ui/brand";
import { ThemeToggle } from "@/shared/ui/theme-toggle";

/**
 * Distraction-free shell for examinations and result review.
 * Only a slim escape bar — no sidebar, nav, or footer.
 */
export default function FocusLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="sticky top-0 z-40 border-b bg-background">
        <div className="mx-auto flex h-12 max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
          <BrandLink />
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              asChild
              className="text-muted-foreground"
            >
              <Link href="/dashboard">Exit</Link>
            </Button>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main
        id="main-content"
        className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 sm:py-10"
      >
        {children}
      </main>
    </div>
  );
}
