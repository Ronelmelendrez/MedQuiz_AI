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
          <form onSubmit={handleSignUp}>
            <div className="flex flex-col gap-5">
              <div className="grid gap-2.5">
                <Label htmlFor="email">Email address</Label>
                <div className="relative">
                  <Mail
                    aria-hidden="true"
                    className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                  />
                  <Input
                    id="email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="h-11 bg-background pl-10"
                  />
                </div>
              </div>
              <div className="grid gap-2.5">
                <Label htmlFor="password">Password</Label>
                <div className="relative">
                  <LockKeyhole
                    aria-hidden="true"
                    className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                  />
                  <Input
                    id="password"
                    type="password"
                    autoComplete="new-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="h-11 bg-background pl-10"
                  />
                </div>
              </div>
              <div className="grid gap-2.5">
                <Label htmlFor="repeat-password">Confirm password</Label>
                <div className="relative">
                  <LockKeyhole
                    aria-hidden="true"
                    className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                  />
                  <Input
                    id="repeat-password"
                    type="password"
                    autoComplete="new-password"
                    required
                    value={repeatPassword}
                    onChange={(e) => setRepeatPassword(e.target.value)}
                    className="h-11 bg-background pl-10"
                  />
                </div>
              </div>
              {error && (
                <p
                  id="signup-error"
                  role="alert"
                  className="rounded-md border border-destructive/20 bg-destructive/5 px-3 py-2.5 text-sm text-destructive"
                >
                  {error}
                </p>
              )}
              <Button
                type="submit"
                className="h-11 w-full"
                disabled={isLoading}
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
            <p className="mt-6 text-center text-sm text-muted-foreground">
              Already have an account?{" "}
              {onBackToLogin ? (
                <button
                  type="button"
                  onClick={onBackToLogin}
                  className="cursor-pointer rounded-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Sign in
                </button>
              ) : (
                <Link
                  href="/auth/login"
                  className="font-semibold text-primary underline-offset-4 hover:underline"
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
