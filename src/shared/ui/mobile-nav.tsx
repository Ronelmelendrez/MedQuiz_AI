"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Menu, X } from "lucide-react";

import { Button } from "@/shared/ui/button";
import { BrandMark } from "@/shared/ui/brand";
import { MainNav } from "@/shared/ui/main-nav";
import { SidebarSubjects } from "@/shared/ui/sidebar-subjects";
import { cn } from "@/shared/lib/utils";

export function MobileNav({
  footer,
  isAdmin = false,
  subjects,
}: {
  footer?: ReactNode;
  isAdmin?: boolean;
  subjects: Array<{ slug: string; name: string; topicCount: number }>;
}) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }

    window.addEventListener("keydown", onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label="Open navigation menu"
        aria-expanded={open}
        className="lg:hidden"
        onClick={() => setOpen(true)}
      >
        <Menu />
      </Button>

      <div
        aria-hidden="true"
        onClick={() => setOpen(false)}
        className={cn(
          "fixed inset-0 z-40 bg-black/50 transition-opacity duration-200",
          open ? "opacity-100" : "pointer-events-none opacity-0",
        )}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Navigation menu"
        inert={!open}
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col border-r bg-card shadow-xl transition-transform duration-200 ease-out",
          open ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex h-16 items-center justify-between border-b px-5">
          <Link
            href="/dashboard"
            className="flex items-center gap-2.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            onClick={() => setOpen(false)}
          >
            <BrandMark />
            <span className="font-heading text-lg font-semibold tracking-tight">
              MedQuiz <span className="text-primary">AI</span>
            </span>
          </Link>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Close navigation menu"
            onClick={() => setOpen(false)}
          >
            <X />
          </Button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4" aria-label="Sidebar">
          <Button
            asChild
            className="mb-4 w-full justify-start bg-primary/10 text-primary hover:bg-primary/15"
          >
            <Link href="/materials/new" onClick={() => setOpen(false)}>
              Add material
            </Link>
          </Button>
          <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Study
          </p>
          <MainNav
            className="flex-col items-stretch gap-1"
            onNavigate={() => setOpen(false)}
            isAdmin={isAdmin}
          />
          <SidebarSubjects subjects={subjects} />
        </nav>

        {footer ? <div className="border-t p-3">{footer}</div> : null}
      </div>
    </>
  );
}
