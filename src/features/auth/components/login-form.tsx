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
import { ArrowRight, LockKeyhole, Mail, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import styles from "@/shared/ui/auth.module.css";

const inputClass =
  "h-12 rounded-none border-[var(--rule)] bg-[var(--paper)] pl-10 shadow-none focus-visible:ring-[var(--signal)]";
const iconClass =
  "absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-soft)]";

export function LoginForm({
  className,
  onCreateAccount,
  ...props
}: React.ComponentPropsWithoutRef<"div"> & {
  onCreateAccount?: () => void;
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();

  const handleGoogleLogin = async () => {
    setIsLoading(true);
    setError(null);

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/onboarding`,
        },
      });
      if (error) throw error;
    } catch (error: unknown) {
      setError(error instanceof Error ? error.message : "An error occurred");
      setIsLoading(false);
    }
  };

  const handleLogin = async (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    const supabase = createClient();
    setIsLoading(true);
    setError(null);

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (error) throw error;
      router.push("/onboarding");
    } catch (error: unknown) {
      setError(error instanceof Error ? error.message : "An error occurred");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className={cn("flex flex-col", className)} {...props}>
      <Card className={styles.sheet}>
        <CardHeader className="space-y-2 p-6 pb-2 sm:p-8 sm:pb-3">
          <CardTitle className="font-[family-name:var(--font-rubric)] text-3xl font-semibold tracking-[0.01em] uppercase">
            Sign in to MedQuiz
          </CardTitle>
          <CardDescription className="text-sm leading-6 text-[var(--ink-soft)]">
            Pick up where you left off and keep moving toward your goals.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-6 pt-6 sm:p-8 sm:pt-6">
          <form onSubmit={handleLogin}>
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
                <div className="flex items-center justify-between gap-3">
                  <Label htmlFor="password" className="font-semibold">
                    Password
                  </Label>
                  <Link
                    href="/auth/forgot-password"
                    className="rounded-sm text-xs font-semibold text-[var(--signal-ink)] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-[var(--signal)]"
                  >
                    Forgot password?
                  </Link>
                </div>
                <div className="relative">
                  <LockKeyhole aria-hidden="true" className={iconClass} />
                  <Input
                    id="password"
                    type="password"
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>
              {error && (
                <p
                  id="login-error"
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
                {isLoading ? "Signing in..." : "Sign in"}
                {!isLoading && <ArrowRight aria-hidden="true" />}
              </Button>
              <div className="flex items-center gap-3" aria-hidden="true">
                <span className="h-px flex-1 bg-[var(--rule)]" />
                <span
                  className="text-xs font-semibold tracking-[0.14em] text-[var(--ink-soft)] uppercase"
                  style={{ fontFamily: "var(--font-rubric), sans-serif" }}
                >
                  or
                </span>
                <span className="h-px flex-1 bg-[var(--rule)]" />
              </div>
              <Button
                type="button"
                variant="outline"
                className="h-12 w-full rounded-none border-[var(--ink)] bg-transparent font-[family-name:var(--font-rubric)] text-base font-bold tracking-[0.08em] uppercase shadow-none hover:bg-[var(--paper-deep)] hover:text-[var(--ink)]"
                disabled={isLoading}
                onClick={handleGoogleLogin}
              >
                Continue with Google
              </Button>
            </div>
            <p className="mt-6 text-center text-sm text-[var(--ink-soft)]">
              New to MedQuiz?{" "}
              {onCreateAccount ? (
                <button
                  type="button"
                  onClick={onCreateAccount}
                  className="cursor-pointer rounded-sm font-semibold text-[var(--signal-ink)] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal)]"
                >
                  Create an account
                </button>
              ) : (
                <Link
                  href="/auth/sign-up"
                  className="font-semibold text-[var(--signal-ink)] underline-offset-4 hover:underline"
                >
                  Create an account
                </Link>
              )}
            </p>
            <p className="mt-6 flex items-center justify-center gap-1.5 text-xs text-[var(--ink-soft)]">
              <ShieldCheck
                aria-hidden="true"
                className="h-3.5 w-3.5 text-[var(--signal-ink)]"
              />
              Your study space is ready when you are.
            </p>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
