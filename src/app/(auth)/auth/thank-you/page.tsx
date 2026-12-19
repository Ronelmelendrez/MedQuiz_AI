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
  const email =
    typeof params.email === "string" ? params.email.trim() : "";

  return (
    <AuthPageShell>
      <Card className="rounded-lg border-border/80 shadow-sm">
        <CardHeader className="space-y-3 p-6 pb-5 text-center sm:p-8 sm:pb-6">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-primary">
            <CheckCircle2 aria-hidden="true" className="h-7 w-7" />
          </span>
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-primary">
            Account created
          </p>
          <CardTitle className="font-heading text-3xl font-medium tracking-tight">
            Thank you
          </CardTitle>
          <CardDescription className="text-sm leading-6">
            Your account request was received. Check your email to confirm your
            address and continue to MedQuiz AI.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-6 pt-0 sm:p-8 sm:pt-0">
          <div className="rounded-lg border bg-muted/40 p-4 text-center">
            <Mail
              aria-hidden="true"
              className="mx-auto h-5 w-5 text-primary"
            />
            <p className="mt-2 text-sm font-medium">Check your inbox</p>
            {email && (
              <p className="mt-1 break-all text-xs text-muted-foreground">
                Confirmation instructions were sent to {email}.
              </p>
            )}
          </div>
          <Button asChild className="mt-6 h-11 w-full">
            <Link href="/auth/login">
              Continue to sign in
              <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
          <p className="mt-4 text-center text-xs leading-5 text-muted-foreground">
            Did not receive an email? Check your spam folder or try signing up
            again.
          </p>
        </CardContent>
      </Card>
    </AuthPageShell>
  );
}
