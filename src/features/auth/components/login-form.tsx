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
import { ArrowRight, Mail, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { getAuthErrorMessage } from "../lib/auth-errors";
import { getSafeNextPath } from "../lib/auth-redirect";
import { getFirstIssue, loginSchema } from "../lib/auth-validation";
import { GoogleOAuthButton } from "./google-oauth-button";
import { PasswordInput } from "./password-input";

type FieldErrors = Partial<Record<"email" | "password", string>>;

export function LoginForm({
  className,
  next,
  ...props
}: React.ComponentPropsWithoutRef<"div"> & {
  next?: string | null;
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();
  const safeNext = getSafeNextPath(next);

  const handleLogin = async (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      const issue = getFirstIssue(parsed.error);
      if (issue && (issue.field === "email" || issue.field === "password")) {
        setFieldErrors({ [issue.field]: issue.message });
      }
      return;
    }

    setFieldErrors({});
    setIsLoading(true);

    try {
      const supabase = createClient();
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: parsed.data.email,
        password: parsed.data.password,
      });
      if (signInError) throw signInError;
      router.replace(safeNext);
      router.refresh();
    } catch (error: unknown) {
      setError(getAuthErrorMessage(error));
      setIsLoading(false);
    }
  };

  return (
    <div className={cn("flex flex-col", className)} {...props}>
      <Card className="rounded-lg border-border/80 shadow-sm">
        <CardHeader className="space-y-2 p-6 pb-5 sm:p-8 sm:pb-6">
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-primary">
            Welcome back
          </p>
          <CardTitle className="font-heading text-3xl font-medium tracking-tight">
            Sign in to MedQuiz
          </CardTitle>
          <CardDescription className="text-sm leading-6">
            Pick up where you left off and keep moving toward your goals.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-6 pt-0 sm:p-8 sm:pt-0">
          <div className="flex flex-col gap-5">
            <GoogleOAuthButton
              next={safeNext}
              disabled={isLoading}
              onError={(message) => setError(message || null)}
            />

            <div className="flex items-center gap-3" aria-hidden="true">
              <span className="h-px flex-1 bg-border" />
              <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                or sign in with email
              </span>
              <span className="h-px flex-1 bg-border" />
            </div>

            <form onSubmit={handleLogin} noValidate>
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
                        fieldErrors.email ? "login-email-error" : undefined
                      }
                      className="h-11 bg-background pl-10"
                    />
                  </div>
                  {fieldErrors.email && (
                    <p
                      id="login-email-error"
                      className="text-xs text-destructive"
                    >
                      {fieldErrors.email}
                    </p>
                  )}
                </div>

                <div className="grid gap-2.5">
                  <div className="flex items-center justify-between gap-3">
                    <Label htmlFor="password">Password</Label>
                    <Link
                      href="/auth/forgot-password"
                      className="text-xs font-medium text-primary underline-offset-4 hover:underline"
                    >
                      Forgot password?
                    </Link>
                  </div>
                  <PasswordInput
                    id="password"
                    name="password"
                    autoComplete="current-password"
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
                      fieldErrors.password ? "login-password-error" : undefined
                    }
                  />
                  {fieldErrors.password && (
                    <p
                      id="login-password-error"
                      className="text-xs text-destructive"
                    >
                      {fieldErrors.password}
                    </p>
                  )}
                </div>

                {error && <FormError id="login-error">{error}</FormError>}

                <Button
                  type="submit"
                  className="h-11 w-full"
                  disabled={isLoading}
                  aria-busy={isLoading || undefined}
                >
                  {isLoading ? "Signing in..." : "Sign in"}
                  {!isLoading && <ArrowRight aria-hidden="true" />}
                </Button>
              </div>
            </form>
          </div>

          <p className="mt-6 text-center text-sm text-muted-foreground">
            New to MedQuiz?{" "}
            <Link
              href={
                safeNext === "/onboarding"
                  ? "/auth/sign-up"
                  : `/auth/sign-up?next=${encodeURIComponent(safeNext)}`
              }
              className="font-semibold text-primary underline-offset-4 hover:underline"
            >
              Create an account
            </Link>
          </p>
          <p className="mt-6 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
            <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5" />
            Your study space is ready when you are.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
