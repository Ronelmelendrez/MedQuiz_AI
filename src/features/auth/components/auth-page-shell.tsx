import type { ReactNode } from "react";
import { BrandLink, BrandMark } from "@/shared/ui/brand";
import ambientStyles from "@/shared/ui/ambient-background.module.css";

export function AuthPageShell({ children }: { children: ReactNode }) {
  return (
    <main
      id="main-content"
      className="relative isolate grid min-h-svh overflow-hidden bg-background lg:grid-cols-2"
    >
      <div className={`${ambientStyles.ambient} z-0`} aria-hidden="true" />

      <section className="relative z-10 hidden min-h-svh overflow-hidden border-r bg-muted/50 px-10 py-9 lg:flex lg:flex-col xl:px-16">
        <div className="relative z-10">
          <BrandLink />
        </div>

        <div className="relative z-10 my-auto max-w-xl py-16">
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-primary">
            Your study workspace
          </p>
          <h1 className="mt-4 max-w-lg font-heading text-5xl leading-[1.08] tracking-tight xl:text-6xl">
            Make every study session count.
          </h1>
          <p className="mt-5 max-w-md text-base leading-7 text-muted-foreground">
            Turn your course materials into focused practice, and keep your
            progress in one thoughtful workspace.
          </p>

          <div className="mt-10 max-w-md rounded-lg border bg-card p-5 shadow-sm">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <BrandMark className="h-9 w-9" />
                <div>
                  <p className="text-sm font-semibold">Practice session</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Renal physiology
                  </p>
                </div>
              </div>
              <span className="rounded-full bg-muted px-2.5 py-1 font-mono text-[11px] tabular-nums text-muted-foreground">
                01 / 20
              </span>
            </div>
            <div className="mt-5 space-y-3" aria-hidden="true">
              <div className="h-2 w-full rounded-full bg-muted">
                <div className="h-2 w-1/5 rounded-full bg-primary" />
              </div>
              <div className="h-2.5 w-11/12 rounded-full bg-muted" />
              <div className="h-2.5 w-3/4 rounded-full bg-muted" />
              <div className="mt-4 flex items-center gap-2 rounded-md border border-primary/20 bg-primary/5 px-3 py-2.5">
                <span className="h-2 w-2 rounded-full bg-primary" />
                <span className="h-2 w-2/3 rounded-full bg-primary/20" />
              </div>
              <div className="flex items-center gap-2 px-3 py-1">
                <span className="h-2 w-2 rounded-full bg-muted-foreground/30" />
                <span className="h-2 w-1/2 rounded-full bg-muted" />
              </div>
            </div>
            <p className="mt-4 border-t pt-3 text-xs text-muted-foreground">
              Practice at your pace. Build understanding as you go.
            </p>
          </div>
        </div>

        <p className="relative z-10 text-xs leading-5 text-muted-foreground">
          Independent AI study practice—not official board-exam material or
          medical advice.
        </p>
      </section>

      <section className="relative z-10 flex min-h-svh items-center justify-center px-5 py-10 sm:px-8 lg:px-12">
        <div className="w-full max-w-md">
          <div className="mb-10 lg:hidden">
            <BrandLink />
          </div>
          {children}
          <p className="mt-8 text-center text-xs text-muted-foreground lg:hidden">
            Independent AI study practice—not official board-exam material or
            medical advice.
          </p>
        </div>
      </section>
    </main>
  );
}
