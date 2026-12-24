import type { ReactNode } from "react";
import { BrandLink, BrandMark } from "@/shared/ui/brand";
import { AmbientBackground } from "@/shared/ui/ambient-background";

export function AuthPageShell({ children }: { children: ReactNode }) {
  return (
    <main
      id="main-content"
      className="relative isolate grid min-h-svh overflow-hidden bg-background lg:grid-cols-2"
    >
      <AmbientBackground className="z-0" />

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

          {/* Same content as before, restyled to match the landing hero
              demo card: stacked cream sheets under a sharp white card. */}
          <div className="group relative mt-10 max-w-md px-2 py-3">
            <div
              aria-hidden="true"
              className="absolute inset-x-4 top-1 bottom-5 rotate-[-2deg] bg-[#e9dfc9] shadow-lg transition-transform duration-300 group-hover:rotate-[-3deg] motion-reduce:transform-none"
            />
            <div
              aria-hidden="true"
              className="absolute inset-x-3 top-2 bottom-3 rotate-[1.4deg] bg-[#f3ecda] shadow-md transition-transform duration-300 group-hover:rotate-[2deg] motion-reduce:transform-none"
            />

            <div className="relative rotate-[-0.4deg] bg-[#fffdf7] p-5 text-[#17201b] shadow-[0_24px_50px_-12px_rgba(0,0,0,0.35)] transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:rotate-0 motion-reduce:transform-none">
              <div className="flex items-center justify-between gap-4 border-b border-[#17201b] pb-3">
                <div className="flex items-center gap-3">
                  <BrandMark className="h-9 w-9" />
                  <div>
                    <p className="text-sm font-semibold">Practice session</p>
                    <p className="mt-0.5 text-xs text-[#17201b]/60">
                      Renal physiology
                    </p>
                  </div>
                </div>
                <span className="border border-[#d9d2bf] bg-white px-2 py-1 font-mono text-[10px] tabular-nums text-[#17201b]/60">
                  01 / 20
                </span>
              </div>

              <div className="mt-4 space-y-3" aria-hidden="true">
                <div className="h-1.5 w-full bg-[#e7dfca]">
                  <div className="h-full w-1/5 bg-[#1d5c4d]" />
                </div>
                <div className="h-2.5 w-11/12 bg-[#eee6d2]" />
                <div className="h-2.5 w-3/4 bg-[#eee6d2]" />
                <div className="mt-4 flex items-center gap-3 border border-[#1d5c4d] bg-[#dcefe4] px-3 py-2.5">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center border border-[#1d5c4d] bg-[#1d5c4d]">
                    <span className="h-1.5 w-1.5 bg-white" />
                  </span>
                  <span className="h-2.5 w-2/3 bg-[#1d5c4d]/25" />
                </div>
                <div className="flex items-center gap-3 border border-[#d9d2bf] bg-white px-3 py-2.5">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center border border-[#b9b09a]">
                    <span className="h-1.5 w-1.5 bg-[#17201b]/30" />
                  </span>
                  <span className="h-2.5 w-1/2 bg-[#eee6d2]" />
                </div>
              </div>

              <p className="mt-4 border-t border-[#17201b]/15 pt-3 text-xs text-[#17201b]/70">
                Practice at your pace. Build understanding as you go.
              </p>
            </div>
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
