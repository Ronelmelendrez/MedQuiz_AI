"use client";

import { useEffect } from "react";
import { Button } from "@/shared/ui/button";

export default function LibraryError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Library route failed to load.", error);
  }, [error]);

  return (
    <section className="mx-auto max-w-lg space-y-4 py-12 text-center">
      <h1 className="text-2xl font-semibold">Your library could not load</h1>
      <p className="text-sm text-muted-foreground">
        Please try again. Your study materials have not been changed.
      </p>
      <Button type="button" onClick={reset}>
        Try again
      </Button>
    </section>
  );
}
