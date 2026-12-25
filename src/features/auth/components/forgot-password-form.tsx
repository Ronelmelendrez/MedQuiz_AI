"use client";

import { cn } from "@/shared/lib/utils";
import { createClient } from "@/shared/lib/supabase/client";
import { Button } from "@/shared/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/ui/card";
import { FormError } from "@/shared/ui/form-error";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";
import { ArrowLeft, ArrowRight, CheckCircle2, Mail } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { getAuthErrorMessage } from "../lib/auth-errors";
import { getAuthCallbackPath, getSafeNextPath } from "../lib/auth-redirect";
import { forgotPasswordSchema, getFirstIssue } from "../lib/auth-validation";

export function ForgotPasswordForm({
  className,
  next,
  ...props
}: React.ComponentPropsWithoutRef<"div"> & {
  next?: string | null;
}) {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleForgotPassword = async (
    e: React.SubmitEvent<HTMLFormElement>,
  ) => {
    e.preventDefault();
    setError(null);

    const parsed = forgotPasswordSchema.safeParse({ email });
    if (!parsed.success) {
      setFieldError(
        getFirstIssue(parsed.error)?.message ?? "Enter your email.",
      );
      return;
    }

    setFieldError(null);
    setIsLoading(true);

    try {
      const supabase = createClient();
      const safeNext = getSafeNextPath(next);
      const updatePasswordPath =
        safeNext === "/onboarding"
          ? "/auth/update-password"
          : `/auth/update-password?next=${encodeURIComponent(safeNext)}`;
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(
        parsed.data.email,
        {
          redirectTo: `${window.location.origin}${getAuthCallbackPath(updatePasswordPath)}`,
        },
      );
      if (resetError) throw resetError;
      setSuccess(true);
    } catch (error: unknown) {
      setError(getAuthErrorMessage(error));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className={cn("flex flex-col", className)} {...props}>
      {success ? (
        <Card className="rounded-lg border-border/80 shadow-sm">
          <CardHeader className="space-y-3 p-6 pb-5 text-center sm:p-8 sm:pb-6">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-primary">
              <CheckCircle2 aria-hidden="true" className="h-7 w-7" />
            </span>
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-primary">
              Check your inbox
            </p>
            <CardTitle className="font-heading text-3xl font-medium tracking-tight">
              Reset link sent
            </CardTitle>
            <CardDescription className="text-sm leading-6">
              If an account exists for {email}, we sent instructions to reset
              your password.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-6 pt-0 sm:p-8 sm:pt-0">
            <div className="rounded-lg border bg-muted/40 p-4 text-center">
              <Mail
                aria-hidden="true"
                className="mx-auto h-5 w-5 text-primary"
              />
              <p className="mt-2 text-sm text-muted-foreground">
                The link expires after a short time. Check your spam folder if
                you do not see it.
              </p>
            </div>
            <Button asChild className="mt-6 h-11 w-full">
              <Link href="/auth/login">
                <ArrowLeft aria-hidden="true" />
                Back to sign in
              </Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Card className="rounded-lg border-border/80 shadow-sm">
          <CardHeader className="space-y-2 p-6 pb-5 sm:p-8 sm:pb-6">
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-primary">
              Account recovery
            </p>
            <CardTitle className="font-heading text-3xl font-medium tracking-tight">
              Forgot password?
            </CardTitle>
            <CardDescription className="text-sm leading-6">
              Enter your email and we&apos;ll send you a link to choose a new
              password.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-6 pt-0 sm:p-8 sm:pt-0">
            <form onSubmit={handleForgotPassword} noValidate>
              <div className="flex flex-col gap-5">
                <div className="grid gap-2.5">
                  <Label htmlFor="email">Email address</Label>
                  <div className="relative">
                    <Mail
                      aria-hidden="true"
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                    />
                    <Input
                      id="email"
                      name="email"
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      autoCapitalize="none"
                      spellCheck={false}
                      placeholder="you@example.com"
                      required
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (fieldError) setFieldError(null);
                      }}
                      aria-invalid={fieldError ? true : undefined}
                      aria-describedby={
                        fieldError ? "forgot-password-email-error" : undefined
                      }
                      className="h-11 bg-background pl-10"
                    />
                  </div>
                  {fieldError && (
                    <p
                      id="forgot-password-email-error"
                      className="text-xs text-destructive"
                    >
                      {fieldError}
                    </p>
                  )}
                </div>

                {error && (
                  <FormError id="forgot-password-error">{error}</FormError>
                )}

                <Button
                  type="submit"
                  className="h-11 w-full"
                  disabled={isLoading}
                  aria-busy={isLoading || undefined}
                >
                  {isLoading ? "Sending..." : "Send reset link"}
                  {!isLoading && <ArrowRight aria-hidden="true" />}
                </Button>
              </div>
            </form>

            <p className="mt-6 text-center text-sm text-muted-foreground">
              Remember your password?{" "}
              <Link
                href="/auth/login"
                className="font-semibold text-primary underline-offset-4 hover:underline"
              >
                Sign in
              </Link>
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
