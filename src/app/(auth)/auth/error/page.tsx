import { AuthPageShell } from "@/features/auth";
import { Button } from "@/shared/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/ui/card";
import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Authentication error",
  description:
    "Authentication could not be completed. Review the error and try again.",
};

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ error?: string | string[] }>;
}) {
  const params = await searchParams;
  const error =
    typeof params.error === "string" && params.error.trim()
      ? params.error.trim()
      : "An unspecified error occurred. Please try again.";

  return (
    <AuthPageShell>
      <Card className="rounded-lg border-border/80 shadow-sm">
        <CardHeader className="space-y-2 p-6 pb-5 sm:p-8 sm:pb-6">
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-primary">
            Authentication
          </p>
          <CardTitle className="font-heading text-3xl font-medium tracking-tight">
            We couldn&apos;t finish signing you in
          </CardTitle>
          <CardDescription className="text-sm leading-6">
            The sign-in link may have expired or already been used. Please try
            again.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-6 pt-0 sm:p-8 sm:pt-0">
          <p
            role="alert"
            className="rounded-md border border-destructive/20 bg-destructive/5 px-3 py-2.5 text-sm break-words text-destructive"
          >
            {error}
          </p>
          <Button asChild className="mt-6 h-11 w-full">
            <Link href="/auth/login">
              <ArrowLeft aria-hidden="true" />
              Back to sign in
            </Link>
          </Button>
          <p className="mt-4 text-center text-sm text-muted-foreground">
            Need an account?{" "}
            <Link
              href="/auth/sign-up"
              className="font-semibold text-primary underline-offset-4 hover:underline"
            >
              Create one
            </Link>
          </p>
        </CardContent>
      </Card>
    </AuthPageShell>
  );
}
