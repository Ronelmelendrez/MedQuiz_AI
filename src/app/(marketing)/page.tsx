import Link from "next/link";
import type { Metadata } from "next";
import {
  ArrowRight,
  BookOpenCheck,
  Check,
  CircleHelp,
  FileUp,
  Lightbulb,
  LineChart,
  ListChecks,
  Sparkles,
  Timer,
  Target,
  type LucideIcon,
} from "lucide-react";
import { LegalLinks } from "@/features/legal";
import { BrandMark } from "@/shared/ui/brand";
import { HeroDemoCarousel } from "./demo-carousel";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { Reveal } from "@/shared/ui/reveal";
import { ThemeToggle } from "@/shared/ui/theme-toggle";
import styles from "./landing.module.css";

export const metadata: Metadata = {
  title: "MedQuiz AI",
  description:
    "Practice medical questions from your coursework with AI-powered explanations and study insights.",
};

const steps: {
  number: string;
  icon: LucideIcon;
  title: string;
  description: string;
}[] = [
  {
    number: "01",
    icon: FileUp,
    title: "Add your course materials",
    description:
      "Upload the lecture files you already use in your medical courses.",
  },
  {
    number: "02",
    icon: Target,
    title: "Choose a subject and topic",
    description:
      "Set your focus and difficulty to shape a practice session for your next exam.",
  },
  {
    number: "03",
    icon: Lightbulb,
    title: "Practice, understand, and review",
    description:
      "Answer focused questions, then use explanations and topic insights to decide what to review next.",
  },
];

const benefits: {
  icon: LucideIcon;
  title: string;
  description: string;
}[] = [
  {
    icon: BookOpenCheck,
    title: "Practice from your coursework",
    description:
      "Keep each session connected to your lecture materials and the topics in your course.",
  },
  {
    icon: CircleHelp,
    title: "Learn from each answer",
    description:
      "See why an answer fits so you can build understanding, not just check a box.",
  },
  {
    icon: LineChart,
    title: "Find your next focus",
    description:
      "Use topic insights to spot areas for review and plan another focused session.",
  },
];

const systemSteps: {
  icon: LucideIcon;
  title: string;
  description: string;
}[] = [
  {
    icon: FileUp,
    title: "Upload your materials",
    description:
      "PDF, DOCX, PPTX, or text — scanned pages fall back to OCR and visual analysis.",
  },
  {
    icon: ListChecks,
    title: "Review before you generate",
    description:
      "Check extracted pages and approved chunks, so questions stay tied to your files.",
  },
  {
    icon: Sparkles,
    title: "Generate by subject and topic",
    description:
      "Multiple-choice and situational questions shaped by topic and difficulty.",
  },
  {
    icon: LineChart,
    title: "Practice, then review",
    description:
      "Timed exams and flashcards, with explanations, history, and topic insights.",
  },
];

export default function MarketingPage() {
  return (
    <main id="main-content" className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 border-b bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-4 sm:px-6 lg:px-8">
          <Link
            href="/"
            className="flex shrink-0 items-center gap-2.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label="MedQuiz AI home"
          >
            <BrandMark />
            <span className="font-heading text-lg font-semibold tracking-tight">
              MedQuiz <span className="text-primary">AI</span>
            </span>
          </Link>

          <nav
            aria-label="Main navigation"
            className="hidden flex-1 items-center justify-center gap-7 md:flex"
          >
            <Link
              href="#how-it-works"
              className="text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              How it works
            </Link>
            <Link
              href="#why-medquiz"
              className="text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              Why MedQuiz
            </Link>
            <Link
              href="#system"
              className="text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              Inside the system
            </Link>
          </nav>

          <div className="ml-auto flex items-center gap-2">
            <ThemeToggle />
            <Button asChild variant="ghost" className="hidden sm:inline-flex">
              <Link href="/auth/login">Log in</Link>
            </Button>
            <Button
              asChild
              className="transition-transform hover:-translate-y-0.5"
            >
              <Link href="/auth/sign-up">
                <span className="hidden sm:inline">Get started</span>
                <span className="sm:hidden">Start</span>
                <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </div>
      </header>

      <section
        aria-labelledby="hero-title"
        className={`relative isolate overflow-hidden border-b border-[#0d2b23] ${styles.hero}`}
      >
        <div className="relative z-10 mx-auto grid max-w-7xl items-start gap-12 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-[1.05fr_0.95fr] lg:gap-10 lg:px-8 lg:py-20">
          <div className={`${styles.heroCopy} lg:mt-14`}>
            <p className="inline-flex items-center gap-2 rounded-full border border-[#f5efe0]/25 bg-[#f5efe0]/10 px-3 py-1.5 font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-[#f5efe0]">
              <Sparkles
                aria-hidden="true"
                className="h-3.5 w-3.5 text-[#f2cf5b]"
              />
              AI study practice for medical students
            </p>
            <h1
              id="hero-title"
              className="mt-6 max-w-2xl font-heading text-5xl leading-[1.04] tracking-tight text-[#f7f2e3] sm:text-6xl lg:text-[4.25rem]"
            >
              Your course materials,
              <span className="mt-1 block text-[#a9d8c2]">
                ready for exam practice.
              </span>
            </h1>
            <p className="mt-6 max-w-xl text-base leading-7 text-[#f5efe0]/75 sm:text-lg sm:leading-8">
              Turn lecture notes, slides, and PDFs into focused medical exam
              questions. Clear explanations and topic insights help you spot
              gaps and decide what to review next.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Button
                asChild
                size="lg"
                className="h-12 bg-[#f5efe0] px-5 text-[#0d2b23] shadow-sm transition-transform hover:-translate-y-0.5 hover:bg-white"
              >
                <Link href="/auth/sign-up">
                  Create your account
                  <ArrowRight aria-hidden="true" />
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="h-12 border-[#f5efe0]/35 bg-transparent px-5 text-[#f5efe0] hover:bg-[#f5efe0]/10 hover:text-white"
              >
                <Link href="#how-it-works">See how it works</Link>
              </Button>
            </div>
            <div className="mt-8 flex flex-wrap gap-x-6 gap-y-3 text-xs text-[#f5efe0]/70">
              <span className="inline-flex items-center gap-2">
                <Check
                  aria-hidden="true"
                  className="h-3.5 w-3.5 text-[#f2cf5b]"
                />
                Questions from your course materials
              </span>
              <span className="inline-flex items-center gap-2">
                <Check
                  aria-hidden="true"
                  className="h-3.5 w-3.5 text-[#f2cf5b]"
                />
                Know what to review next
              </span>
            </div>
          </div>

          <div className={styles.heroPreview}>
            <HeroDemoCarousel />
          </div>
        </div>
      </section>

      <section
        id="how-it-works"
        aria-labelledby="steps-title"
        className="scroll-mt-24 py-20 sm:py-24"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <Reveal>
            <div className="mx-auto max-w-2xl text-center">
              <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-primary">
                How it works
              </p>
              <h2
                id="steps-title"
                className="mt-3 font-heading text-3xl tracking-tight sm:text-4xl"
              >
                Turn your course materials into an intentional study loop.
              </h2>
              <p className="mt-4 leading-7 text-muted-foreground">
                Built for medical students who want exam practice that follows
                what they are learning.
              </p>
            </div>
          </Reveal>

          <ol className="mt-12 grid gap-4 md:grid-cols-3">
            {steps.map(({ number, icon: Icon, title, description }, index) => (
              <li
                key={number}
                className="group rounded-xl border bg-card p-6 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:shadow-md motion-reduce:transform-none"
              >
                <Reveal delay={index * 120}>
                  <div className="flex items-center justify-between">
                    <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-muted text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                      <Icon aria-hidden="true" className="h-5 w-5" />
                    </span>
                    <span className="font-mono text-xs tabular-nums text-muted-foreground">
                      {number}
                    </span>
                  </div>
                  <h3 className="mt-6 font-heading text-xl">{title}</h3>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">
                    {description}
                  </p>
                </Reveal>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section
        id="why-medquiz"
        aria-labelledby="benefits-title"
        className="scroll-mt-24 border-y bg-muted/45 py-20 sm:py-24"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <Reveal>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="max-w-2xl">
                <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-primary">
                  Why MedQuiz AI
                </p>
                <h2
                  id="benefits-title"
                  className="mt-3 font-heading text-3xl tracking-tight sm:text-4xl"
                >
                  Spend less time guessing what to study next.
                </h2>
              </div>
              <p className="max-w-md leading-7 text-muted-foreground">
                Course-based questions, clear explanations, and topic feedback
                help you practice with purpose and focus on learning gaps.
              </p>
            </div>
          </Reveal>

          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {benefits.map(({ icon: Icon, title, description }, index) => (
              <Reveal key={title} delay={index * 120} className="h-full">
                <Card className="h-full border-border/80 bg-card/90 p-6 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:shadow-md motion-reduce:transform-none">
                  <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Icon aria-hidden="true" className="h-5 w-5" />
                  </span>
                  <h3 className="mt-5 font-heading text-xl">{title}</h3>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">
                    {description}
                  </p>
                </Card>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section
        id="system"
        aria-labelledby="system-title"
        className="scroll-mt-24 py-20 sm:py-24"
      >
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-[0.95fr_1.05fr] lg:gap-16 lg:px-8">
          <div>
            <Reveal>
              <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-primary">
                Inside the system
              </p>
              <h2
                id="system-title"
                className="mt-3 font-heading text-3xl tracking-tight sm:text-4xl"
              >
                From lecture files to a focused session — in one workspace.
              </h2>
              <p className="mt-4 leading-7 text-muted-foreground">
                MedQuiz AI is built around your coursework, not a generic
                question bank. Every step stays connected to the materials you
                uploaded and reviewed.
              </p>
            </Reveal>

            <ol className="mt-8 space-y-5">
              {systemSteps.map(({ icon: Icon, title, description }, index) => (
                <li key={title} className="flex gap-4">
                  <Reveal delay={index * 120}>
                    <div className="flex gap-4">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        <Icon aria-hidden="true" className="h-5 w-5" />
                      </span>
                      <div>
                        <h3 className="font-heading text-lg leading-snug">
                          {title}
                        </h3>
                        <p className="mt-1 text-sm leading-6 text-muted-foreground">
                          {description}
                        </p>
                      </div>
                    </div>
                  </Reveal>
                </li>
              ))}
            </ol>
          </div>

          <Reveal delay={150}>
            <div
              aria-label="Illustrative preview of a MedQuiz practice session"
              className="overflow-hidden rounded-xl border bg-card shadow-xl shadow-primary/5"
            >
              <div className="flex items-center gap-2 border-b bg-muted/50 px-4 py-3">
                <span aria-hidden="true" className="flex gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-destructive/60" />
                  <span className="h-2.5 w-2.5 rounded-full bg-flag/60" />
                  <span className="h-2.5 w-2.5 rounded-full bg-correct/60" />
                </span>
                <span className="ml-2 font-mono text-[11px] text-muted-foreground">
                  MedQuiz AI workspace
                </span>
                <span className="ml-auto rounded-full bg-primary/10 px-2 py-0.5 font-mono text-[10px] font-medium text-primary">
                  Illustrative preview
                </span>
              </div>

              <div className="p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                      Clinical physiology
                    </p>
                    <p className="mt-1 font-heading text-xl">
                      Cardiac output, preload &amp; afterload
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-full border bg-muted/60 px-2.5 py-1 text-xs text-muted-foreground">
                    <Timer aria-hidden="true" className="h-3.5 w-3.5" />
                    Timed exam available
                  </span>
                </div>

                <dl className="mt-6 space-y-3 text-sm">
                  <div className="flex items-center justify-between gap-4 rounded-lg border bg-muted/40 px-3.5 py-3">
                    <dt className="text-muted-foreground">Source material</dt>
                    <dd className="flex min-w-0 items-center gap-2 text-right font-medium">
                      <span className="truncate">
                        Lecture 4 · Cardiovascular physiology
                      </span>
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-correct/10 px-2 py-0.5 text-[11px] font-medium text-correct">
                        <Check aria-hidden="true" className="h-3 w-3" />
                        Reviewed
                      </span>
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4 rounded-lg border bg-muted/40 px-3.5 py-3">
                    <dt className="text-muted-foreground">Session</dt>
                    <dd className="text-right font-medium">
                      Practice · Multiple choice · 20 questions
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4 rounded-lg border bg-muted/40 px-3.5 py-3">
                    <dt className="text-muted-foreground">Each answer</dt>
                    <dd className="text-right font-medium">
                      Explanation with its source
                    </dd>
                  </div>
                </dl>

                <div className="mt-6 flex items-start gap-3 rounded-lg border border-primary/25 bg-primary/5 px-3.5 py-3">
                  <Target
                    aria-hidden="true"
                    className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                  />
                  <p className="text-sm leading-6">
                    <span className="font-medium">Next review:</span>{" "}
                    Frank-Starling mechanism — revisit the explanation, then run
                    another focused topic session.
                  </p>
                </div>

                <p className="mt-4 text-[11px] leading-5 text-muted-foreground">
                  Preview shown for illustration. Your sessions are generated
                  from the files you upload and review.
                </p>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <div className="relative mx-auto max-w-7xl overflow-hidden rounded-2xl bg-primary px-6 py-12 text-primary-foreground sm:px-10 sm:py-16">
          <div
            aria-hidden="true"
            className="absolute -right-24 -top-32 h-80 w-80 rounded-full border border-primary-foreground/10"
          />
          <div
            aria-hidden="true"
            className="absolute -right-10 -top-16 h-52 w-52 rounded-full border border-primary-foreground/10"
          />
          <Reveal>
            <div className="relative z-10 max-w-2xl">
              <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] opacity-80">
                Start with one topic
              </p>
              <h2 className="mt-3 font-heading text-3xl tracking-tight sm:text-4xl">
                Get focused practice from the materials you already have.
              </h2>
              <p className="mt-4 max-w-xl leading-7 opacity-85">
                Create an account, add your course files, and start with a topic
                you want to strengthen.
              </p>
              <Button
                asChild
                size="lg"
                variant="secondary"
                className="mt-7 h-12 px-5 shadow-sm transition-transform hover:-translate-y-0.5"
              >
                <Link href="/auth/sign-up">
                  Create your account
                  <ArrowRight aria-hidden="true" />
                </Link>
              </Button>
            </div>
          </Reveal>
        </div>
      </section>

      <footer className="border-t bg-card">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
          <div className="flex items-center gap-2.5">
            <BrandMark className="h-7 w-7" />
            <span className="font-heading text-base font-semibold">
              MedQuiz <span className="text-primary">AI</span>
            </span>
          </div>
          <p className="max-w-xl text-xs leading-5 text-muted-foreground md:text-center">
            Independent AI study practice. Generated content may be inaccurate;
            this is not medical advice or official board-exam material.
          </p>
          <LegalLinks className="text-sm text-muted-foreground" />
        </div>
      </footer>

      <div className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 p-3 shadow-[0_-8px_24px_hsl(var(--foreground)/0.08)] backdrop-blur-md sm:hidden">
        <div className="mx-auto flex max-w-md items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">Start practicing</p>
            <p className="truncate text-xs text-muted-foreground">
              Turn your course materials into quizzes.
            </p>
          </div>
          <Button asChild size="lg" className="shrink-0">
            <Link href="/auth/sign-up">
              Get started
              <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </div>
    </main>
  );
}
