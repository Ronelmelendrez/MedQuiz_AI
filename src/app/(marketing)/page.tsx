import Link from "next/link";
import type { Metadata } from "next";
import { Barlow_Condensed, Libre_Franklin } from "next/font/google";
import { ArrowRight } from "lucide-react";
import { LegalLinks } from "@/features/legal";
import { BrandMark } from "@/shared/ui/brand";
import { ThemeToggle } from "@/shared/ui/theme-toggle";
import { StudyDeskItem } from "./study-desk-item";
import styles from "./landing.module.css";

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

export const metadata: Metadata = {
  title: "MedQuiz AI",
  description:
    "Practice medical questions from your coursework with AI-powered explanations and study insights.",
};

const steps = [
  {
    number: "01",
    title: "Add your course materials",
    description:
      "Upload the lecture files you already use in your medical courses — PDFs, slides, and documents become the source set for your questions.",
    tag: "PDF · DOCX · PPTX · text",
  },
  {
    number: "02",
    title: "Choose a subject and topic",
    description:
      "Set your focus and difficulty to shape a practice session for your next exam, drawn only from the materials you added.",
    tag: "Subject · topic · difficulty",
  },
  {
    number: "03",
    title: "Practice, understand, and review",
    description:
      "Answer focused questions, then use explanations and topic insights to decide what to review next.",
    tag: "Explanation + source on every item",
  },
] as const;

const benefits = [
  {
    label: "Source-grounded",
    title: "Practice from your coursework",
    description:
      "Keep each session connected to your lecture materials and the topics in your course — not a generic question bank.",
  },
  {
    label: "Explanation-first",
    title: "Learn from each answer",
    description:
      "See why an answer fits, tied back to your source material, so you build understanding instead of checking a box.",
  },
  {
    label: "Next focus",
    title: "Find what to review next",
    description:
      "Use topic insights to spot the areas that need another pass and plan the next focused session.",
  },
] as const;

const insightRows = [
  {
    topic: "Cardiovascular physiology",
    questions: "18",
    lastScore: "78%",
    focus: "Review",
  },
  {
    topic: "Renal mechanisms",
    questions: "12",
    lastScore: "83%",
    focus: "Practised",
  },
  {
    topic: "Respiratory gas exchange",
    questions: "9",
    lastScore: "56%",
    focus: "Review first",
  },
] as const;

export default function MarketingPage() {
  return (
    <main
      id="main-content"
      className={`${styles.page} ${rubric.variable} ${sheet.variable} min-h-screen`}
      style={{ fontFamily: "var(--font-sheet), sans-serif" }}
    >
      <header className={styles.desk}>
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-4 sm:px-6 lg:px-8">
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

      <section aria-labelledby="hero-title" className={styles.desk}>
        <div className="mx-auto grid max-w-7xl items-center gap-14 px-4 pt-14 pb-20 sm:px-6 lg:grid-cols-[0.92fr_1.08fr] lg:gap-12 lg:px-8 lg:pt-20 lg:pb-28">
          <div className={styles.riseIn}>
            <h1
              id="hero-title"
              className={`${styles.rubricTitle} text-[3.4rem] sm:text-6xl xl:text-7xl`}
            >
              Your course materials, ready for exam practice.
            </h1>
            <p className="mt-6 max-w-xl text-base leading-8 text-[var(--paper)]/85 sm:text-lg">
              Turn lecture notes, slides, and PDFs into focused medical exam
              questions. Clear explanations and topic insights help you spot
              gaps and decide what to review next.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-3">
              <Link
                href="/auth/sign-up"
                className={`${styles.ctaOnDark} inline-flex h-12 items-center gap-2 bg-[var(--cta)] px-6 font-[family-name:var(--font-rubric)] text-base font-bold tracking-[0.08em] text-[var(--cta-foreground)] uppercase shadow-lg transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--highlight)]`}
              >
                Create your account
                <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </Link>
              <Link
                href="#how-it-works"
                className="inline-flex h-12 items-center border border-[var(--rule-on-desk)] px-6 font-[family-name:var(--font-rubric)] text-base font-bold tracking-[0.08em] text-[var(--paper)] uppercase transition-colors hover:bg-[var(--paper)]/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--highlight)]"
              >
                See how it works
              </Link>
            </div>
            <p className="mt-8 max-w-md text-sm leading-6 text-[var(--paper)]/70">
              Questions from your course materials. Know what to review next.
            </p>
          </div>

          <div className={`${styles.sheetStack} ${styles.riseInLate}`}>
            <div className={styles.sourceSheet} aria-hidden="true">
              <p className={styles.printedLabel}>Your lecture notes</p>
              <p className={styles.sourceSheetBody}>
                Cardiac output = stroke volume × heart rate. Increased venous
                return raises end-diastolic volume; by the Frank–Starling
                mechanism, greater stretch of ventricular myocardium increases
                contractile force…
              </p>
            </div>
            <div className="relative pt-12 pl-2 sm:pt-14 sm:pl-10 lg:pt-20 lg:pl-14">
              <StudyDeskItem />
            </div>
            <p className="relative z-10 mt-10 text-sm text-[var(--paper)]/75">
              The item above is a synthetic demonstration. Your items are
              generated from the files you upload.
            </p>
          </div>
        </div>
      </section>

      <section
        id="how-it-works"
        aria-labelledby="steps-title"
        className={`${styles.paperBand} scroll-mt-16 py-20 sm:py-24`}
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl">
            <h2
              id="steps-title"
              className={`${styles.rubricTitle} text-4xl sm:text-5xl`}
            >
              Turn your course materials into an intentional study loop.
            </h2>
            <p className="mt-4 max-w-xl leading-7 text-[var(--ink-soft)] [text-wrap:pretty]">
              Built for medical students who want exam practice that follows
              what they are learning.
            </p>
          </div>

          <ol className="mt-12">
            {steps.map((step) => (
              <li key={step.number} className={styles.ledgerRow}>
                <span className={styles.ledgerNumber} aria-hidden="true">
                  {step.number}
                </span>
                <div>
                  <h3
                    className="text-2xl font-semibold"
                    style={{ fontFamily: "var(--font-rubric), sans-serif" }}
                  >
                    <span className="sr-only">Step {step.number}: </span>
                    {step.title}
                  </h3>
                  <p className="mt-2 max-w-xl text-sm leading-7 text-[var(--ink-soft)]">
                    {step.description}
                  </p>
                </div>
                <span className={styles.rowTag}>{step.tag}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section
        id="why-medquiz"
        aria-labelledby="benefits-title"
        className={`${styles.paperBand} scroll-mt-16 border-t-2 border-[var(--ink)] py-20 sm:py-24`}
      >
        <div className="mx-auto grid max-w-7xl gap-12 px-4 sm:px-6 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16 lg:px-8">
          <div>
            <h2
              id="benefits-title"
              className={`${styles.rubricTitle} text-4xl sm:text-5xl`}
            >
              Spend less time guessing what to study next.
            </h2>
            <p className="mt-4 max-w-md leading-7 text-[var(--ink-soft)]">
              Course-based questions, clear explanations, and topic feedback
              help you practice with purpose and focus on learning gaps.
            </p>

            <div className="mt-10 overflow-x-auto">
              <p className="sr-only">
                Illustrative topic insights table showing questions practised,
                last score, and suggested next focus per topic.
              </p>
              <table className={styles.insightTable} aria-hidden="true">
                <caption className="pb-3 text-left text-xs text-[var(--ink-soft)]">
                  Topic insights — illustrative data
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Topic</th>
                    <th scope="col" className={styles.num}>
                      Questions
                    </th>
                    <th scope="col" className={styles.num}>
                      Last score
                    </th>
                    <th scope="col" className={styles.focusCol}>
                      Next focus
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {insightRows.map((row) => (
                    <tr key={row.topic}>
                      <td>{row.topic}</td>
                      <td className={styles.num}>{row.questions}</td>
                      <td className={styles.num}>{row.lastScore}</td>
                      <td className={styles.focusCol}>{row.focus}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div>
            {benefits.map((benefit) => (
              <div
                key={benefit.title}
                className="border-t-2 border-[var(--ink)] py-7 first:border-t-0 first:pt-0"
              >
                <h3
                  className="text-2xl font-semibold"
                  style={{ fontFamily: "var(--font-rubric), sans-serif" }}
                >
                  {benefit.title}
                </h3>
                <p className="mt-2 max-w-lg text-sm leading-7 text-[var(--ink-soft)]">
                  {benefit.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section
        className={`${styles.halftoneBand} px-4 py-20 sm:px-6 sm:py-24 lg:px-8`}
      >
        <div className="mx-auto max-w-7xl">
          <h2
            className={`${styles.rubricTitle} max-w-3xl text-4xl sm:text-6xl`}
          >
            Get focused practice from the materials you already have.
          </h2>
          <p className="mt-5 max-w-xl leading-7 text-[var(--paper)]/85 [text-wrap:pretty]">
            Create an account, add your course files, and start with a topic you
            want to strengthen.
          </p>
          <Link
            href="/auth/sign-up"
            className={`${styles.ctaOnDark} mt-8 inline-flex h-12 items-center gap-2 bg-[var(--cta)] px-6 font-[family-name:var(--font-rubric)] text-base font-bold tracking-[0.08em] text-[var(--cta-foreground)] uppercase transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--highlight)]`}
          >
            Create your account
            <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </Link>
        </div>
      </section>

      <footer className={styles.desk}>
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-10 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
          <div className="flex items-center gap-2.5">
            <BrandMark className="h-7 w-7" />
            <span
              className="text-base font-semibold"
              style={{ fontFamily: "var(--font-rubric), sans-serif" }}
            >
              MedQuiz <span style={{ color: "var(--highlight)" }}>AI</span>
            </span>
          </div>
          <p className="max-w-xl text-xs leading-5 text-[var(--paper)]/70 md:text-center">
            Independent AI study practice. Generated content may be inaccurate;
            this is not medical advice or official board-exam material.
          </p>
          <LegalLinks className="text-sm text-[var(--paper)]/80" />
        </div>
      </footer>

      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--rule)] bg-[var(--paper)] p-3 text-[var(--ink)] shadow-[0_-8px_24px_rgb(0_0_0/0.25)] sm:hidden">
        <div className="mx-auto flex max-w-md items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">Start practicing</p>
            <p className="truncate text-xs text-[var(--ink-soft)]">
              Turn your course materials into quizzes.
            </p>
          </div>
          <Link
            href="/auth/sign-up"
            className="inline-flex h-11 shrink-0 items-center gap-2 bg-[var(--cta)] px-4 text-sm font-bold text-[var(--cta-foreground)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal)]"
          >
            Get started
            <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </main>
  );
}
