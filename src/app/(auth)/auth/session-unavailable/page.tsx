"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { AlertTriangle, LoaderCircle } from "lucide-react";
import { Button } from "@/shared/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/ui/card";

export default function SessionUnavailablePage() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <Card className="w-full max-w-md shadow-sm">
        <CardHeader className="items-center text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-muted text-primary">
            <AlertTriangle aria-hidden="true" className="h-5 w-5" />
          </span>
          <CardTitle className="text-xl">
            Can&apos;t verify your session right now
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-center">
          <p className="text-sm leading-6 text-muted-foreground">
            The authentication service is temporarily unavailable. Your sign-in
            has not been cleared. Try again in a moment.
          </p>
          <Button
            type="button"
            className="w-full"
            disabled={isPending}
            aria-busy={isPending || undefined}
            onClick={() => startTransition(() => router.refresh())}
          >
            {isPending && <LoaderCircle className="animate-spin" />}
            {isPending ? "Retrying..." : "Try again"}
          </Button>
        </CardContent>
      </Card>
    </main>
  );
}
