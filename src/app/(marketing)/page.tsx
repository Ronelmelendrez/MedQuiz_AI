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
  ShieldCheck,
  Sparkles,
  Target,
  type LucideIcon,
} from "lucide-react";
import { LegalLinks } from "@/features/legal";
import { Badge } from "@/shared/ui/badge";
import { BrandMark } from "@/shared/ui/brand";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { Reveal } from "@/shared/ui/reveal";
import { ThemeToggle } from "@/shared/ui/theme-toggle";
import { AmbientBackground } from "@/shared/ui/ambient-background";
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
        className="relative isolate overflow-hidden border-b"
      >
        <AmbientBackground className="z-0" />
        <div className="relative z-10 mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-[1.05fr_0.95fr] lg:gap-10 lg:px-8 lg:py-24">
          <div className={styles.heroCopy}>
            <p className="inline-flex items-center gap-2 rounded-full border bg-card/80 px-3 py-1.5 font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-primary shadow-sm">
              <Sparkles aria-hidden="true" className="h-3.5 w-3.5" />
              AI study practice for medical students
            </p>
            <h1
              id="hero-title"
              className="mt-6 max-w-2xl font-heading text-5xl leading-[1.04] tracking-tight sm:text-6xl lg:text-[4.25rem]"
            >
              Your course materials,
              <span className="mt-1 block text-primary">
                ready for exam practice.
              </span>
            </h1>
            <p className="mt-6 max-w-xl text-base leading-7 text-muted-foreground sm:text-lg sm:leading-8">
              Turn lecture notes, slides, and PDFs into focused medical exam
              questions. Clear explanations and topic insights help you spot
              gaps and decide what to review next.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Button
                asChild
                size="lg"
                className="h-12 px-5 shadow-sm transition-transform hover:-translate-y-0.5"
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
                className="h-12 bg-background/80 px-5"
              >
                <Link href="#how-it-works">See how it works</Link>
              </Button>
            </div>
            <div className="mt-8 flex flex-wrap gap-x-6 gap-y-3 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-2">
                <Check
                  aria-hidden="true"
                  className="h-3.5 w-3.5 text-primary"
                />
                Questions from your course materials
              </span>
              <span className="inline-flex items-center gap-2">
                <Check
                  aria-hidden="true"
                  className="h-3.5 w-3.5 text-primary"
                />
                Know what to review next
              </span>
            </div>
          </div>

          <div className={styles.heroPreview}>
            <div className="relative mx-auto max-w-lg px-2 py-4 sm:px-8 sm:py-8">
              <div
                className="absolute inset-8 rounded-full bg-primary/10 blur-3xl"
                aria-hidden="true"
              />
              <div className={styles.previewFloat}>
                <Card
                  aria-label="Illustrative study session preview"
                  className="relative border-border/80 bg-card/95 p-5 shadow-xl shadow-primary/5 backdrop-blur-sm sm:p-6"
                >
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        <BookOpenCheck aria-hidden="true" className="h-5 w-5" />
                      </span>
                      <div>
                        <p className="text-sm font-semibold">
                          Practice session
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          Clinical physiology
                        </p>
                      </div>
                    </div>
                    <Badge
                      variant="secondary"
                      className="shrink-0 font-mono text-[10px] tabular-nums"
                    >
                      04 / 20
                    </Badge>
                  </div>

                  <div className="mt-6 rounded-lg border bg-muted/50 p-4 sm:p-5">
                    <div className="flex items-center justify-between gap-3">
                      <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                        Practice question
                      </p>
                      <span className="rounded-full bg-primary/10 px-2 py-1 text-[10px] font-medium text-primary">
                        From your materials
                      </span>
                    </div>
                    <p className="mt-4 font-heading text-lg leading-7 sm:text-xl">
                      Which concept from your lecture best explains this
                      clinical scenario?
                    </p>
                    <div className="mt-5 space-y-2.5">
                      <div className="flex items-center gap-3 rounded-md border border-primary/30 bg-primary/5 px-3 py-3 text-sm">
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                          <Check aria-hidden="true" className="h-3 w-3" />
                        </span>
                        Apply the underlying mechanism
                      </div>
                      <div className="flex items-center gap-3 rounded-md border bg-card px-3 py-3 text-sm text-muted-foreground">
                        <span className="h-5 w-5 shrink-0 rounded-full border" />
                        Recall an isolated fact
                      </div>
                      <div className="flex items-center gap-3 rounded-md border bg-card px-3 py-3 text-sm text-muted-foreground">
                        <span className="h-5 w-5 shrink-0 rounded-full border" />
                        Review a related topic
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 flex items-center justify-between gap-4">
                    <div className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
                      <ShieldCheck
                        aria-hidden="true"
                        className="h-4 w-4 shrink-0 text-primary"
                      />
                      <span className="truncate">
                        Explanation and source included
                      </span>
                    </div>
                    <span className="font-mono text-[10px] tabular-nums text-muted-foreground">
                      20 questions
                    </span>
                  </div>
                </Card>
              </div>

              <div className="absolute -left-1 top-12 hidden items-center gap-2 rounded-lg border bg-card/95 px-3 py-2.5 text-xs shadow-lg sm:flex lg:-left-4">
                <FileUp aria-hidden="true" className="h-4 w-4 text-primary" />
                <span className="font-medium">Your lecture notes</span>
              </div>
              <div className="absolute -right-1 bottom-10 hidden items-center gap-2 rounded-lg border bg-card/95 px-3 py-2.5 text-xs shadow-lg sm:flex lg:-right-4">
                <Target aria-hidden="true" className="h-4 w-4 text-primary" />
                <span className="font-medium">Topic insights</span>
              </div>
            </div>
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
