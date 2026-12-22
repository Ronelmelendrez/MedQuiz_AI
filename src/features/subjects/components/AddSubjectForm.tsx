"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { createSubjectAction } from "../actions/createSubject";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";
import { FormError } from "@/shared/ui/form-error";

export function AddSubjectForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setPending(true);
    let result: Awaited<ReturnType<typeof createSubjectAction>>;
    try {
      result = await createSubjectAction({ name });
    } catch {
      setPending(false);
      setError("Could not create the subject. Please try again.");
      return;
    }
    setPending(false);

    if (!result.ok) {
      setError(result.error.message);
      return;
    }

    setName("");
    router.push(`/subjects/${result.value.slug}`);
    router.refresh();
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-3 sm:flex-row sm:items-end"
    >
      <div className="grid flex-1 gap-2">
        <Label htmlFor="custom-subject-name" className="font-semibold">
          Add a custom subject
        </Label>
        <Input
          id="custom-subject-name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={80}
          placeholder="e.g. Emergency medicine"
          disabled={pending}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "custom-subject-error" : undefined}
          className="h-11 rounded-none border-[var(--rule)] bg-[var(--paper)] shadow-none focus-visible:ring-[var(--signal)]"
        />
        {error && (
          <FormError id="custom-subject-error">{error}</FormError>
        )}
      </div>
      <Button
        type="submit"
        disabled={pending}
        className="rounded-none bg-[var(--cta)] font-[family-name:var(--font-rubric)] font-bold tracking-[0.08em] text-[var(--cta-foreground)] uppercase shadow-none hover:bg-[var(--signal-ink)]"
      >
        <Plus />
        {pending ? "Adding..." : "Add subject"}
      </Button>
    </form>
  );
}
