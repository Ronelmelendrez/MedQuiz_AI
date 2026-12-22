import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Mail } from "lucide-react";
import { AuthPageShell } from "@/features/auth";
import { Button } from "@/shared/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/ui/card";
import styles from "@/shared/ui/auth.module.css";

export const metadata: Metadata = {
  title: "Thank you",
  description:
    "Your MedQuiz AI account request was received. Check your email to continue.",
};

export default async function ThankYouPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string }>;
}) {
  const params = await searchParams;
  const email = typeof params.email === "string" ? params.email.trim() : "";

  return (
    <AuthPageShell>
      <Card className={styles.sheet}>
        <CardHeader className="space-y-3 p-6 pb-2 text-center sm:p-8 sm:pb-3">
          <span className="mx-auto flex h-12 w-12 items-center justify-center border border-[var(--signal)] text-[var(--signal-ink)]">
            <CheckCircle2 aria-hidden="true" className="h-6 w-6" />
          </span>
          <CardTitle className="font-[family-name:var(--font-rubric)] text-3xl font-semibold tracking-[0.01em] uppercase">
            Thank you
          </CardTitle>
          <CardDescription className="text-sm leading-6 text-[var(--ink-soft)]">
            Your account request was received. Check your email to confirm your
            address and continue to MedQuiz AI.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-6 pt-6 sm:p-8 sm:pt-6">
          <div className="border border-[var(--rule)] bg-[var(--paper-deep)] p-4 text-center">
            <Mail
              aria-hidden="true"
              className="mx-auto h-5 w-5 text-[var(--signal-ink)]"
            />
            <p className="mt-2 text-sm font-medium">Check your inbox</p>
            {email && (
              <p className="mt-1 break-all text-xs text-muted-foreground">
                Confirmation instructions were sent to {email}.
              </p>
            )}
          </div>
          <Button
            asChild
            className="mt-6 h-12 w-full rounded-none bg-[var(--signal)] font-[family-name:var(--font-rubric)] text-base font-bold tracking-[0.08em] text-[var(--signal-foreground)] uppercase shadow-none hover:bg-[var(--signal-ink)]"
          >
            <Link href="/auth/login">
              Continue to sign in
              <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
          <p className="mt-4 text-center text-xs leading-5 text-[var(--ink-soft)]">
            Did not receive an email? Check your spam folder or try signing up
            again.
          </p>
        </CardContent>
      </Card>
    </AuthPageShell>
  );
}
