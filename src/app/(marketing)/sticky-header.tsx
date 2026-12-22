"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import { BrandMark } from "@/shared/ui/brand";
import { ThemeToggle } from "@/shared/ui/theme-toggle";
import { cn } from "@/shared/lib/utils";
import styles from "./landing.module.css";

/**
 * Landing header: sticky, and compacts (64px -> 56px) with a shadow once
 * the page scrolls. Motion is disabled under prefers-reduced-motion via
 * the motion-reduce variant; height never clips content (inner row is
 * h-full and items are vertically centered).
 */
export function StickyHeader() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      data-scrolled={scrolled || undefined}
      className={cn(
        styles.desk,
        "sticky top-0 z-40 border-b transition-[height,box-shadow,border-color] duration-300 ease-out motion-reduce:transition-none",
        scrolled
          ? "h-14 border-[var(--rule-on-desk)] shadow-[0_16px_40px_-16px_rgb(0_0_0/0.5)]"
          : "h-16 border-transparent shadow-none",
      )}
    >
      <div className="mx-auto flex h-full max-w-7xl items-center gap-6 px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="flex shrink-0 items-center gap-2.5 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--highlight)]"
          aria-label="MedQuiz AI home"
        >
          <BrandMark />
          <span
            className="text-lg font-semibold tracking-tight"
            style={{ fontFamily: "var(--font-rubric), sans-serif" }}
          >
            MedQuiz <span style={{ color: "var(--highlight)" }}>AI</span>
          </span>
        </Link>

        <nav
          aria-label="Main navigation"
          className="hidden flex-1 items-center justify-center gap-7 md:flex"
        >
          <Link
            href="#how-it-works"
            className="text-sm text-[var(--paper)]/80 transition-colors hover:text-[var(--paper)] focus-visible:outline-2 focus-visible:outline-[var(--highlight)]"
          >
            How it works
          </Link>
          <Link
            href="#why-medquiz"
            className="text-sm text-[var(--paper)]/80 transition-colors hover:text-[var(--paper)] focus-visible:outline-2 focus-visible:outline-[var(--highlight)]"
          >
            Why MedQuiz
          </Link>
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <ThemeToggle />
          <Link
            href="/auth/login"
            className="hidden px-3 py-2 text-sm font-medium text-[var(--paper)]/85 transition-colors hover:text-[var(--paper)] focus-visible:outline-2 focus-visible:outline-[var(--highlight)] sm:inline-flex"
          >
            Log in
          </Link>
          <Link
            href="/auth/sign-up"
            className={`${styles.ctaOnDark} inline-flex items-center gap-2 bg-[var(--cta)] px-4 py-2.5 font-[family-name:var(--font-rubric)] text-sm font-bold tracking-[0.08em] text-[var(--cta-foreground)] uppercase transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--highlight)]`}
          >
            <span className="hidden sm:inline">Get started</span>
            <span className="sm:hidden">Start</span>
            <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </header>
  );
}
