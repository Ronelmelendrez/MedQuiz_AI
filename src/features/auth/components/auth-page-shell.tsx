import type { ReactNode } from "react";
import { Barlow_Condensed, Libre_Franklin } from "next/font/google";
import Link from "next/link";
import { BrandMark } from "@/shared/ui/brand";
import styles from "@/shared/ui/auth.module.css";

const rubric = Barlow_Condensed({
  variable: "--font-rubric",
  display: "swap",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

const sheet = Libre_Franklin({
  variable: "--font-sheet",
  display: "swap",
  subsets: ["latin"],
  weight: ["400", "600", "700"],
});

function BrandOnDesk() {
  return (
    <Link
      href="/"
      aria-label="MedQuiz AI home"
      className="inline-flex items-center gap-2.5 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--highlight)]"
    >
      <BrandMark />
      <span
        className="text-lg font-semibold tracking-tight"
        style={{ fontFamily: "var(--font-rubric), sans-serif" }}
      >
        MedQuiz <span style={{ color: "var(--highlight)" }}>AI</span>
      </span>
    </Link>
  );
}

export function AuthPageShell({ children }: { children: ReactNode }) {
  return (
    <main
      id="main-content"
      className={`${styles.page} ${rubric.variable} ${sheet.variable} relative grid min-h-svh lg:grid-cols-[1fr_1.05fr]`}
      style={{ fontFamily: "var(--font-sheet), sans-serif" }}
    >
      <section
        className={`${styles.desk} relative hidden overflow-hidden px-10 py-9 lg:flex lg:flex-col xl:px-16`}
      >
        <div className="relative z-10">
          <BrandOnDesk />
        </div>

        <div
          className="relative z-10 my-auto max-w-xl py-16"
        >
          <h1 className={`${styles.rubricTitle} max-w-lg text-5xl xl:text-6xl`}>
            Make every study session count.
          </h1>
          <p className="mt-5 max-w-md text-base leading-7 text-[var(--paper)]/85">
            Turn your course materials into focused practice, and keep your
            progress in one thoughtful workspace.
          </p>

          <div
            className={`${styles.miniSheet} mt-10 max-w-md`}
            aria-hidden="true"
          >
            <div
              className={
                styles.sheetHeaderRule +
                " flex items-baseline justify-between gap-4 pb-3"
              }
            >
              <div>
                <p className="text-sm font-semibold">Practice session</p>
                <p
                  className="mt-0.5 text-xs"
                  style={{ color: "var(--ink-soft)" }}
                >
                  Renal physiology
                </p>
              </div>
              <span
                className="text-sm font-semibold tabular-nums"
                style={{ fontFamily: "var(--font-rubric), sans-serif" }}
              >
                01 / 20
              </span>
            </div>
            <p className="mt-4 text-[0.95rem] leading-6 font-semibold">
              Excess aldosterone action on the collecting duct most directly
              causes which change?
            </p>
            <div className="mt-4 grid gap-2">
              <p className={styles.miniOption}>
                <span className={styles.miniOptionLetter}>A</span>
                Sodium reabsorption rises; potassium excretion rises with it
              </p>
              <p
                className={styles.miniOption}
                style={{ color: "var(--ink-soft)" }}
              >
                <span className={styles.miniOptionLetter}>B</span>
                Sodium excretion rises; potassium is retained
              </p>
            </div>
            <p
              className="mt-4 border-t pt-3 text-xs"
              style={{ borderColor: "var(--rule)", color: "var(--ink-soft)" }}
            >
              Practice at your pace. Build understanding as you go.
            </p>
          </div>
        </div>

        <p className="relative z-10 text-xs leading-5 text-[var(--paper)]/70">
          Independent AI study practice—not official board-exam material or
          medical advice.
        </p>
      </section>

      <section className="relative flex min-h-svh items-center justify-center px-5 py-10 sm:px-8 lg:px-12">
        <div className="w-full max-w-md">
          <div className={`${styles.desk} mb-8 px-5 py-4 lg:hidden`}>
            <BrandOnDesk />
          </div>
          {children}
          <p
            className="mt-8 text-center text-xs leading-5 lg:hidden"
            style={{ color: "var(--ink-soft)" }}
          >
            Independent AI study practice—not official board-exam material or
            medical advice.
          </p>
        </div>
      </section>
    </main>
  );
}
