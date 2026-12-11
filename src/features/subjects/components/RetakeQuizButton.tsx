"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Play } from "lucide-react";
import { startExamAction } from "@/features/exam-session";
import { Button } from "@/shared/ui/button";

export function RetakeQuizButton({
  configId,
  jobId,
  label = "Retake quiz",
}: {
  configId: string;
  jobId: string | null;
  label?: string;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function retake() {
    if (!jobId) return;
    setError(null);
    startTransition(async () => {
      const result = await startExamAction(configId, jobId);
      if (!result.ok) {
        setError(result.error.message);
        return;
      }
      router.push(`/exam/${result.value}`);
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={!jobId || pending}
        onClick={retake}
      >
        <Play />
        {pending ? "Starting..." : label}
      </Button>
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
