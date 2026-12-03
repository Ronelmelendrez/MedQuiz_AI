import Link from "next/link";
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
import { ThemeToggle } from "@/shared/ui/theme-toggle";
import ambientStyles from "@/shared/ui/ambient-background.module.css";
import styles from "./landing.module.css";

const steps: {
  number: string;
  icon: LucideIcon;
  title: string;
  description: string;
}[] = [
  {
    number: "01",
    icon: FileUp,
    title: "Bring your materials",
    description:
      "Add the lecture PDFs, documents, and slides you already use to study.",
  },
  {
    number: "02",
    icon: Target,
    title: "Choose your focus",
    description:
      "Pick a subject, topic, and difficulty to shape a practice session around your goals.",
  },
  {
    number: "03",
    icon: Lightbulb,
    title: "Practice and review",
    description:
      "Work through focused questions, then use explanations and topic insights to guide your next pass.",
  },
];

const benefits: {
  icon: LucideIcon;
  title: string;
  description: string;
}[] = [
  {
    icon: BookOpenCheck,
    title: "Grounded in your coursework",
    description:
      "Keep practice connected to the materials and topics you are responsible for learning.",
  },
  {
    icon: CircleHelp,
    title: "Explanations with context",
    description:
      "Understand why an answer fits and use the reasoning to strengthen your next attempt.",
  },
  {
    icon: LineChart,
    title: "A clearer next step",
    description:
      "Review performance by topic and decide where another focused session can help.",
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
        <div className={`${ambientStyles.ambient} z-0`} aria-hidden="true" />
        <div className="relative z-10 mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-[1.05fr_0.95fr] lg:gap-10 lg:px-8 lg:py-24">
          <div className={styles.heroCopy}>
            <p className="inline-flex items-center gap-2 rounded-full border bg-card/80 px-3 py-1.5 font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-primary shadow-sm">
              <Sparkles aria-hidden="true" className="h-3.5 w-3.5" />A more
              focused way to study
            </p>
            <h1
              id="hero-title"
              className="mt-6 max-w-2xl font-heading text-5xl leading-[1.04] tracking-tight sm:text-6xl lg:text-[4.25rem]"
            >
              Study with intention.
              <span className="mt-1 block text-primary">
                Practice with confidence.
              </span>
            </h1>
            <p className="mt-6 max-w-xl text-base leading-7 text-muted-foreground sm:text-lg sm:leading-8">
              Turn your course materials into focused medical exam practice,
              with clear explanations and a better sense of what to revisit.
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
                Built around your materials
              </span>
              <span className="inline-flex items-center gap-2">
                <Check
                  aria-hidden="true"
                  className="h-3.5 w-3.5 text-primary"
                />
                Practice at your own pace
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
          <div className="mx-auto max-w-2xl text-center">
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-primary">
              A clearer study loop
            </p>
            <h2
              id="steps-title"
              className="mt-3 font-heading text-3xl tracking-tight sm:text-4xl"
            >
              From course material to meaningful practice.
            </h2>
            <p className="mt-4 leading-7 text-muted-foreground">
              A straightforward workflow keeps your effort focused on learning,
              not building another study system.
            </p>
          </div>

          <ol className="mt-12 grid gap-4 md:grid-cols-3">
            {steps.map(({ number, icon: Icon, title, description }) => (
              <li
                key={number}
                className="group rounded-xl border bg-card p-6 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:shadow-md motion-reduce:transform-none"
              >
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
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-primary">
                Made for the way you study
              </p>
              <h2
                id="benefits-title"
                className="mt-3 font-heading text-3xl tracking-tight sm:text-4xl"
              >
                Less busywork. More useful review.
              </h2>
            </div>
            <p className="max-w-md leading-7 text-muted-foreground">
              Move beyond generic drills with practice shaped around your
              material, followed by feedback you can use.
            </p>
          </div>

          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {benefits.map(({ icon: Icon, title, description }) => (
              <Card
                key={title}
                className="border-border/80 bg-card/90 p-6 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:shadow-md motion-reduce:transform-none"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Icon aria-hidden="true" className="h-5 w-5" />
                </span>
                <h3 className="mt-5 font-heading text-xl">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  {description}
                </p>
              </Card>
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
          <div className="relative z-10 max-w-2xl">
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] opacity-80">
              Your next study session starts here
            </p>
            <h2 className="mt-3 font-heading text-3xl tracking-tight sm:text-4xl">
              Make your materials work harder for you.
            </h2>
            <p className="mt-4 max-w-xl leading-7 opacity-85">
              Build a more focused practice routine, one topic at a time.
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
    </main>
  );
}
