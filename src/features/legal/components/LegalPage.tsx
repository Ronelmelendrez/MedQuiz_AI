import Link from "next/link";
import { BrandMark } from "@/shared/ui/brand";
import { LegalLinks } from "./LegalLinks";

export function LegalPage({
  currentPage,
  eyebrow,
  title,
  description,
  children,
}: {
  currentPage: "privacy" | "terms";
  eyebrow: string;
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <main
      id="main-content"
      className="min-h-screen px-4 py-8 sm:px-6 sm:py-12 lg:px-8"
    >
      <div className="mx-auto max-w-4xl space-y-8">
        <header className="flex flex-col gap-5 border-b pb-6 sm:flex-row sm:items-center sm:justify-between">
          <Link
            href="/"
            className="flex w-fit items-center gap-2.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <BrandMark />
            <span className="font-heading text-lg font-semibold tracking-tight">
              MedQuiz <span className="text-primary">AI</span>
            </span>
          </Link>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted-foreground">
            <Link
              href="/privacy"
              aria-current={currentPage === "privacy" ? "page" : undefined}
              className="hover:text-foreground"
            >
              Privacy
            </Link>
            <Link
              href="/terms"
              aria-current={currentPage === "terms" ? "page" : undefined}
              className="hover:text-foreground"
            >
              Terms
            </Link>
            <Link href="/" className="hover:text-foreground">
              Home
            </Link>
          </div>
        </header>

        <section className="space-y-2">
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-primary">
            {eyebrow}
          </p>
          <h1 className="font-heading text-3xl tracking-tight sm:text-4xl">
            {title}
          </h1>
          <p className="max-w-3xl text-muted-foreground">{description}</p>
          <p className="font-mono text-xs text-muted-foreground">
            Last updated December 3, 2026
          </p>
        </section>

        <article className="rounded-xl border bg-card p-5 shadow-sm sm:p-8">
          <div className="space-y-8">{children}</div>
        </article>

        <footer className="flex flex-col gap-3 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>
            MedQuiz AI is an independent study practice tool, not an official
            board-exam product or medical advice.
          </p>
          <LegalLinks className="shrink-0" />
        </footer>
      </div>
    </main>
  );
}

export function LegalSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-3">
      <h2 className="font-heading text-xl font-semibold tracking-tight">
        {title}
      </h2>
      <div className="space-y-3 text-sm leading-7 text-muted-foreground">
        {children}
      </div>
    </section>
  );
}
