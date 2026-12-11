"use client";

import { useEffect } from "react";
import { Button } from "@/shared/ui/button";

export default function SubjectsError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Subject workspace failed to load.", error);
  }, [error]);

  return (
    <section className="space-y-3" role="alert">
      <h1 className="font-heading text-2xl">Could not load subjects</h1>
      <p className="text-sm text-muted-foreground">
        Please try again. Your study data has not been changed.
      </p>
      <Button type="button" onClick={reset}>
        Try again
      </Button>
    </section>
  );
}
