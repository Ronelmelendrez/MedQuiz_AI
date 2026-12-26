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
import { Label } from "@/shared/ui/label";
import { ArrowRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { getAuthErrorMessage } from "../lib/auth-errors";
import { getSafeNextPath } from "../lib/auth-redirect";
import { getFirstIssue, updatePasswordSchema } from "../lib/auth-validation";
import { PasswordInput } from "./password-input";

type FieldErrors = Partial<Record<"password" | "confirmPassword", string>>;

export function UpdatePasswordForm({
  className,
  next,
  ...props
}: React.ComponentPropsWithoutRef<"div"> & {
  next?: string | null;
}) {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();

  const handleUpdatePassword = async (
    e: React.SubmitEvent<HTMLFormElement>,
  ) => {
    e.preventDefault();
    setError(null);

    const parsed = updatePasswordSchema.safeParse({
      password,
      confirmPassword,
    });
    if (!parsed.success) {
      const issue = getFirstIssue(parsed.error);
      if (
        issue &&
        (issue.field === "password" || issue.field === "confirmPassword")
      ) {
        setFieldErrors({ [issue.field]: issue.message });
      }
      return;
    }

    setFieldErrors({});
    setIsLoading(true);

    try {
      const supabase = createClient();
      const { error: updateError } = await supabase.auth.updateUser({
        password: parsed.data.password,
      });
      if (updateError) throw updateError;

      const { error: signOutError } = await supabase.auth.signOut({
        scope: "global",
      });
      if (signOutError) {
        setError(
          "Your password changed, but other sessions could not be signed out. Review the session controls in Settings.",
        );
        setIsLoading(false);
        return;
      }

      router.replace(
        `/auth/login?passwordChanged=1&next=${encodeURIComponent(getSafeNextPath(next))}`,
      );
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
            Account recovery
          </p>
          <CardTitle className="font-heading text-3xl font-medium tracking-tight">
            Choose a new password
          </CardTitle>
          <CardDescription className="text-sm leading-6">
            Make it strong and unique. You&apos;ll use it to sign in from now
            on.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-6 pt-0 sm:p-8 sm:pt-0">
          <form onSubmit={handleUpdatePassword} noValidate>
            <div className="flex flex-col gap-5">
              <div className="grid gap-2.5">
                <Label htmlFor="password">New password</Label>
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
                      ? "update-password-error"
                      : "update-password-hint"
                  }
                />
                {fieldErrors.password ? (
                  <p
                    id="update-password-error"
                    className="text-xs text-destructive"
                  >
                    {fieldErrors.password}
                  </p>
                ) : (
                  <p
                    id="update-password-hint"
                    className="text-xs text-muted-foreground"
                  >
                    Use at least 8 characters, including a letter and a number.
                  </p>
                )}
              </div>

              <div className="grid gap-2.5">
                <Label htmlFor="confirm-password">Confirm new password</Label>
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
                  aria-invalid={fieldErrors.confirmPassword ? true : undefined}
                  aria-describedby={
                    fieldErrors.confirmPassword
                      ? "update-confirm-password-error"
                      : undefined
                  }
                />
                {fieldErrors.confirmPassword && (
                  <p
                    id="update-confirm-password-error"
                    className="text-xs text-destructive"
                  >
                    {fieldErrors.confirmPassword}
                  </p>
                )}
              </div>

              {error && (
                <FormError id="update-password-submit-error">{error}</FormError>
              )}

              <Button
                type="submit"
                className="h-11 w-full"
                disabled={isLoading}
                aria-busy={isLoading || undefined}
              >
                {isLoading ? "Saving..." : "Save new password"}
                {!isLoading && <ArrowRight aria-hidden="true" />}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
