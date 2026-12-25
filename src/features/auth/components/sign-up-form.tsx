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
import { ArrowRight, Mail } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { getAuthErrorMessage } from "../lib/auth-errors";
import { getAuthCallbackPath, getSafeNextPath } from "../lib/auth-redirect";
import { getFirstIssue, signUpSchema } from "../lib/auth-validation";
import { GoogleOAuthButton } from "./google-oauth-button";
import { PasswordInput } from "./password-input";

type FieldErrors = Partial<
  Record<"email" | "password" | "confirmPassword", string>
>;

export function SignUpForm({
  className,
  next,
  ...props
}: React.ComponentPropsWithoutRef<"div"> & {
  next?: string | null;
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();
  const safeNext = getSafeNextPath(next);

  const handleSignUp = async (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    const parsed = signUpSchema.safeParse({
      email,
      password,
      confirmPassword,
    });
    if (!parsed.success) {
      const issue = getFirstIssue(parsed.error);
      if (
        issue &&
        (issue.field === "email" ||
          issue.field === "password" ||
          issue.field === "confirmPassword")
      ) {
        setFieldErrors({ [issue.field]: issue.message });
      }
      return;
    }

    setFieldErrors({});
    setIsLoading(true);

    try {
      const supabase = createClient();
      const emailRedirectTo = `${window.location.origin}${getAuthCallbackPath(safeNext)}`;
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: parsed.data.email,
        password: parsed.data.password,
        options: { emailRedirectTo },
      });
      if (signUpError) throw signUpError;

      if (data.session) {
        router.replace(safeNext);
        router.refresh();
        return;
      }

      router.replace(
        `/auth/thank-you?email=${encodeURIComponent(parsed.data.email)}`,
      );
    } catch (error: unknown) {
      setError(getAuthErrorMessage(error));
      setIsLoading(false);
    }
  };

  const loginHref =
    safeNext === "/onboarding"
      ? "/auth/login"
      : `/auth/login?next=${encodeURIComponent(safeNext)}`;

  return (
    <div className={cn("flex flex-col", className)} {...props}>
      <Card className="rounded-lg border-border/80 shadow-sm">
        <CardHeader className="space-y-2 p-6 pb-5 sm:p-8 sm:pb-6">
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-primary">
            Get started
          </p>
          <CardTitle className="font-heading text-3xl font-medium tracking-tight">
            Create your account
          </CardTitle>
          <CardDescription className="text-sm leading-6">
            Set up your study space and keep your progress in one place.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-6 pt-0 sm:p-8 sm:pt-0">
          <div className="flex flex-col gap-5">
            <GoogleOAuthButton
              next={safeNext}
              label="Sign up with Google"
              disabled={isLoading}
              onError={(message) => setError(message || null)}
            />

            <div className="flex items-center gap-3" aria-hidden="true">
              <span className="h-px flex-1 bg-border" />
              <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                or sign up with email
              </span>
              <span className="h-px flex-1 bg-border" />
            </div>

            <form onSubmit={handleSignUp} noValidate>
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
                        if (fieldErrors.email) {
                          setFieldErrors((current) => ({
                            ...current,
                            email: undefined,
                          }));
                        }
                      }}
                      aria-invalid={fieldErrors.email ? true : undefined}
                      aria-describedby={
                        fieldErrors.email ? "signup-email-error" : undefined
                      }
                      className="h-11 bg-background pl-10"
                    />
                  </div>
                  {fieldErrors.email && (
                    <p
                      id="signup-email-error"
                      className="text-xs text-destructive"
                    >
                      {fieldErrors.email}
                    </p>
                  )}
                </div>

                <div className="grid gap-2.5">
                  <Label htmlFor="password">Password</Label>
                  <PasswordInput
                    id="password"
                    name="password"
                    autoComplete="new-password"
                    required
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (fieldErrors.password) {
                        setFieldErrors((current) => ({
                          ...current,
                          password: undefined,
                        }));
                      }
                    }}
                    aria-invalid={fieldErrors.password ? true : undefined}
                    aria-describedby={
                      fieldErrors.password
                        ? "signup-password-error"
                        : "signup-password-hint"
                    }
                  />
                  {fieldErrors.password ? (
                    <p
                      id="signup-password-error"
                      className="text-xs text-destructive"
                    >
                      {fieldErrors.password}
                    </p>
                  ) : (
                    <p
                      id="signup-password-hint"
                      className="text-xs text-muted-foreground"
                    >
                      Use at least 8 characters, including a letter and a
                      number.
                    </p>
                  )}
                </div>

                <div className="grid gap-2.5">
                  <Label htmlFor="confirm-password">Confirm password</Label>
                  <PasswordInput
                    id="confirm-password"
                    name="confirm-password"
                    autoComplete="new-password"
                    required
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (fieldErrors.confirmPassword) {
                        setFieldErrors((current) => ({
                          ...current,
                          confirmPassword: undefined,
                        }));
                      }
                    }}
                    aria-invalid={
                      fieldErrors.confirmPassword ? true : undefined
                    }
                    aria-describedby={
                      fieldErrors.confirmPassword
                        ? "signup-confirm-password-error"
                        : undefined
                    }
                  />
                  {fieldErrors.confirmPassword && (
                    <p
                      id="signup-confirm-password-error"
                      className="text-xs text-destructive"
                    >
                      {fieldErrors.confirmPassword}
                    </p>
                  )}
                </div>

                {error && <FormError id="signup-error">{error}</FormError>}

                <Button
                  type="submit"
                  className="h-11 w-full"
                  disabled={isLoading}
                  aria-busy={isLoading || undefined}
                >
                  {isLoading ? "Creating an account..." : "Create account"}
                  {!isLoading && <ArrowRight aria-hidden="true" />}
                </Button>

                <p className="text-center text-xs leading-5 text-muted-foreground">
                  By creating an account, you agree to the{" "}
                  <Link
                    href="/terms"
                    className="underline underline-offset-4 hover:text-foreground"
                  >
                    Terms
                  </Link>{" "}
                  and acknowledge the{" "}
                  <Link
                    href="/privacy"
                    className="underline underline-offset-4 hover:text-foreground"
                  >
                    Privacy Notice
                  </Link>
                  .
                </p>
              </div>
            </form>
          </div>

          <p className="mt-6 text-center text-sm text-muted-foreground">
            Already have an account?{" "}
            <Link
              href={loginHref}
              className="font-semibold text-primary underline-offset-4 hover:underline"
            >
              Sign in
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
