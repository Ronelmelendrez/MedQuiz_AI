"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BookOpenCheck,
  CheckCircle2,
  GraduationCap,
  Upload,
} from "lucide-react";
import type { Subject } from "@/features/subjects";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/ui/card";
import { Checkbox } from "@/shared/ui/checkbox";
import { Label } from "@/shared/ui/label";
import { cn } from "@/shared/lib/utils";
import { completeOnboardingAction } from "../actions/completeOnboarding";
import { SCHOOL_YEAR_OPTIONS } from "../schemas/onboarding";

type OnboardingViewProps = {
  subjects: Subject[];
  initialSchoolYear: string | null;
  initialSelectedSubjectIds: string[];
};

export function OnboardingView({
  subjects,
  initialSchoolYear,
  initialSelectedSubjectIds,
}: OnboardingViewProps) {
  const router = useRouter();
  const [schoolYear, setSchoolYear] = useState<string>(
    SCHOOL_YEAR_OPTIONS.find((option) => option === initialSchoolYear) ?? "",
  );
  const [selectedSubjectIds, setSelectedSubjectIds] = useState(
    initialSelectedSubjectIds,
  );
  const [error, setError] = useState<string | null>(null);
  const [nextSubjectId, setNextSubjectId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await completeOnboardingAction({
        schoolYear,
        selectedSubjectIds,
      });

      if (!result.ok) {
        setError(result.error.message);
        return;
      }

      setNextSubjectId(result.value.subjectId);
    });
  }

  if (nextSubjectId) {
    const nextSubject = subjects.find(
      (subject) => subject.id === nextSubjectId,
    );
    return (
      <section className="mx-auto w-full max-w-3xl space-y-6">
        <div className="space-y-2">
          <Badge variant="secondary" className="gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Setup complete
          </Badge>
          <h1 className="font-heading text-3xl tracking-tight sm:text-4xl">
            Your study space is ready
          </h1>
          <p className="max-w-2xl text-muted-foreground">
            Start with {nextSubject?.name ?? "your selected subject"}: add a
            topic, upload your course material, then generate a quiz from it.
          </p>
        </div>
        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <BookOpenCheck className="h-5 w-5 text-primary" />
              Your first quiz in three steps
            </CardTitle>
            <CardDescription>
              Your selected subject will be ready in the Library.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <ol className="grid gap-3 sm:grid-cols-3">
              {[
                {
                  icon: BookOpenCheck,
                  title: "Create a topic",
                  detail: "Group a course or unit under your subject.",
                },
                {
                  icon: Upload,
                  title: "Upload material",
                  detail: "Add lecture notes, slides, or a study guide.",
                },
                {
                  icon: GraduationCap,
                  title: "Generate a quiz",
                  detail: "Practice with questions based on your source.",
                },
              ].map(({ icon: Icon, title, detail }, index) => (
                <li key={title} className="rounded-lg border bg-muted/30 p-4">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Step {index + 1}
                  </p>
                  <Icon
                    className="mt-3 h-5 w-5 text-primary"
                    aria-hidden="true"
                  />
                  <p className="mt-2 text-sm font-semibold">{title}</p>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    {detail}
                  </p>
                </li>
              ))}
            </ol>
            <Button
              onClick={() =>
                router.push(
                  `/library?subjectId=${encodeURIComponent(nextSubjectId)}&onboarding=1`,
                )
              }
            >
              Open your library
              <ArrowRight />
            </Button>
          </CardContent>
        </Card>
      </section>
    );
  }

  return (
    <section className="mx-auto w-full max-w-4xl space-y-6">
      <header className="space-y-2">
        <Badge variant="secondary">Personalize your study space</Badge>
        <h1 className="font-heading text-3xl tracking-tight sm:text-4xl">
          Let&apos;s get you set up
        </h1>
        <p className="max-w-2xl text-muted-foreground">
          Tell us where you are in your studies and what you&apos;re learning.
          We&apos;ll use this to get your Library ready for your first upload.
        </p>
      </header>

      <form onSubmit={handleSubmit} className="space-y-5">
        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle className="text-lg">Your study details</CardTitle>
            <CardDescription>
              Choose your current school year and the subjects you want to focus
              on.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid max-w-md gap-2">
              <Label htmlFor="school-year">School year</Label>
              <select
                id="school-year"
                required
                value={schoolYear}
                onChange={(event) => setSchoolYear(event.currentTarget.value)}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                <option value="" disabled>
                  Select your year
                </option>
                {SCHOOL_YEAR_OPTIONS.map((option) => (
                  <option value={option} key={option}>
                    {option}
                  </option>
                ))}
              </select>
            </div>

            <fieldset className="space-y-3">
              <legend className="text-sm font-medium">
                Subjects to focus on
              </legend>
              <p className="text-sm text-muted-foreground">
                Select at least one. You can organize materials by topic in your
                Library.
              </p>
              {subjects.length > 0 ? (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {subjects.map((subject) => {
                    const checked = selectedSubjectIds.includes(subject.id);
                    const checkboxId = `onboarding-subject-${subject.id}`;
                    return (
                      <label
                        key={subject.id}
                        htmlFor={checkboxId}
                        className={cn(
                          "flex min-h-14 cursor-pointer items-center gap-3 rounded-lg border p-3 transition-colors",
                          checked
                            ? "border-primary/50 bg-primary/[0.04]"
                            : "hover:bg-muted/50",
                        )}
                      >
                        <Checkbox
                          id={checkboxId}
                          checked={checked}
                          onCheckedChange={(isChecked) => {
                            setSelectedSubjectIds((current) =>
                              isChecked === true
                                ? [...current, subject.id]
                                : current.filter((id) => id !== subject.id),
                            );
                          }}
                        />
                        <span className="text-sm font-medium">
                          {subject.name}
                        </span>
                      </label>
                    );
                  })}
                </div>
              ) : (
                <p className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
                  No subjects are available right now. Please try again later.
                </p>
              )}
            </fieldset>
          </CardContent>
        </Card>

        {error && (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        )}
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-muted-foreground">
            Your choices are saved to your private profile.
          </p>
          <Button
            type="submit"
            disabled={
              isPending || !schoolYear || selectedSubjectIds.length === 0
            }
          >
            {isPending ? "Saving your setup..." : "Continue"}
            {!isPending && <ArrowRight />}
          </Button>
        </div>
      </form>
    </section>
  );
}
