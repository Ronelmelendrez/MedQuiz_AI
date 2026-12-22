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
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";
import { ArrowRight, LockKeyhole, Mail } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import styles from "@/shared/ui/auth.module.css";

const inputClass =
  "h-12 rounded-none border-[var(--rule)] bg-[var(--paper)] pl-10 shadow-none focus-visible:ring-[var(--signal)]";
const iconClass =
  "absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-soft)]";

export function SignUpForm({
  className,
  onBackToLogin,
  ...props
}: React.ComponentPropsWithoutRef<"div"> & {
  onBackToLogin?: () => void;
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [repeatPassword, setRepeatPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();

  const handleSignUp = async (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    const supabase = createClient();
    setIsLoading(true);
    setError(null);

    if (password !== repeatPassword) {
      setError("Passwords do not match");
      setIsLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/onboarding`,
        },
      });
      if (error) throw error;
      router.replace(
        data.session
          ? "/onboarding"
          : `/auth/thank-you?email=${encodeURIComponent(email)}`,
      );
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : "An error occurred";
      setError(
        message.toLowerCase().includes("email rate limit exceeded")
          ? "Sign-up email limit reached. Configure custom SMTP for this hosted Supabase project, or wait for the email limit to reset before trying again."
          : message,
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className={cn("flex flex-col", className)} {...props}>
      <Card className={styles.sheet}>
        <CardHeader className="space-y-2 p-6 pb-2 sm:p-8 sm:pb-3">
          <CardTitle className="font-[family-name:var(--font-rubric)] text-3xl font-semibold tracking-[0.01em] uppercase">
            Create your account
          </CardTitle>
          <CardDescription className="text-sm leading-6 text-[var(--ink-soft)]">
            Set up your study space and keep your progress in one place.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-6 pt-6 sm:p-8 sm:pt-6">
          <form onSubmit={handleSignUp}>
            <div className="flex flex-col gap-5">
              <div className="grid gap-2.5">
                <Label htmlFor="email" className="font-semibold">
                  Email address
                </Label>
                <div className="relative">
                  <Mail aria-hidden="true" className={iconClass} />
                  <Input
                    id="email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>
              <div className="grid gap-2.5">
                <Label htmlFor="password" className="font-semibold">
                  Password
                </Label>
                <div className="relative">
                  <LockKeyhole aria-hidden="true" className={iconClass} />
                  <Input
                    id="password"
                    type="password"
                    autoComplete="new-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>
              <div className="grid gap-2.5">
                <Label htmlFor="repeat-password" className="font-semibold">
                  Confirm password
                </Label>
                <div className="relative">
                  <LockKeyhole aria-hidden="true" className={iconClass} />
                  <Input
                    id="repeat-password"
                    type="password"
                    autoComplete="new-password"
                    required
                    value={repeatPassword}
                    onChange={(e) => setRepeatPassword(e.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>
              {error && (
                <p
                  id="signup-error"
                  role="alert"
                  className="border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-sm text-destructive"
                >
                  {error}
                </p>
              )}
              <Button
                type="submit"
                className="h-12 w-full rounded-none bg-[var(--signal)] font-[family-name:var(--font-rubric)] text-base font-bold tracking-[0.08em] text-[var(--signal-foreground)] uppercase shadow-none hover:bg-[var(--signal-ink)]"
                disabled={isLoading}
              >
                {isLoading ? "Creating an account..." : "Create account"}
                {!isLoading && <ArrowRight aria-hidden="true" />}
              </Button>
              <p className="text-center text-xs leading-5 text-[var(--ink-soft)]">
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
            <p className="mt-6 text-center text-sm text-[var(--ink-soft)]">
              Already have an account?{" "}
              {onBackToLogin ? (
                <button
                  type="button"
                  onClick={onBackToLogin}
                  className="cursor-pointer rounded-sm font-semibold text-[var(--signal-ink)] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal)]"
                >
                  Sign in
                </button>
              ) : (
                <Link
                  href="/auth/login"
                  className="font-semibold text-[var(--signal-ink)] underline-offset-4 hover:underline"
                >
                  Sign in
                </Link>
              )}
            </p>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
