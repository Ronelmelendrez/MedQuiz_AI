"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createTextMaterialAction } from "../actions/createTextMaterial";
import { processTextMaterialAction } from "../actions/processTextMaterial";
import { MAX_PASTED_TEXT_LENGTH } from "../schemas/material";
import { Button } from "@/shared/ui/button";
import { Label } from "@/shared/ui/label";
import { notify } from "@/shared/ui/toast";
import { ProgressIndicator } from "@/shared/ui/progress-indicator";
import type { Result } from "@/shared/lib/result";

type PasteTextFormProps = {
  subjectId: string;
  defaultTitle: string;
  resolveTopic: (title: string) => Promise<Result<string>>;
};

export function PasteTextForm({
  subjectId,
  defaultTitle,
  resolveTopic,
}: PasteTextFormProps) {
  const router = useRouter();
  const [title, setTitle] = useState(defaultTitle);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [duplicateTitle, setDuplicateTitle] = useState<string | null>(null);
  const [savedMaterialId, setSavedMaterialId] = useState<string | null>(null);
  const [progressDetail, setProgressDetail] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const remaining = MAX_PASTED_TEXT_LENGTH - text.length;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSaving) return;

    setError(null);
    setIsSaving(true);
    setProgressDetail("Preparing pasted material");
    try {
      const topic = await resolveTopic(title);
      if (!topic.ok) {
        setError(topic.error.message);
        return;
      }

      const created = await createTextMaterialAction({
        subjectId,
        topicId: topic.value,
        title,
        text,
        allowDuplicate: duplicateTitle !== null,
      });
      if (!created.ok) {
        setError(created.error.message);
        return;
      }
      if (created.value.status === "duplicate") {
        setDuplicateTitle(created.value.existingTitle);
        return;
      }

      setSavedMaterialId(created.value.materialId);
      setProgressDetail("Processing pasted material");
      const processed = await processTextMaterialAction({
        materialId: created.value.materialId,
        jobId: created.value.jobId,
      });
      if (!processed.ok) {
        setError(
          `The text was saved, but processing did not finish: ${processed.error.message}`,
        );
        router.refresh();
        return;
      }

      notify.success(
        "Material added successfully. Review and approve it before generating a quiz.",
      );
      setText("");
      setDuplicateTitle(null);
      setSavedMaterialId(created.value.materialId);
      router.push(`/library/${created.value.materialId}`);
    } catch {
      setError("Could not save the pasted material. Please try again.");
    } finally {
      setIsSaving(false);
      setProgressDetail(null);
    }
  }

  return (
    <form className="space-y-4" onSubmit={(event) => void submit(event)}>
      <div className="grid gap-2">
        <Label htmlFor="pasted-material-title">Title</Label>
        <input
          id="pasted-material-title"
          value={title}
          onChange={(event) => {
            setTitle(event.target.value);
            setDuplicateTitle(null);
            setSavedMaterialId(null);
          }}
          maxLength={120}
          required
          className="h-10 rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
      </div>

      <div className="grid gap-2">
        <Label htmlFor="pasted-material-text">Study text</Label>
        <textarea
          id="pasted-material-text"
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setDuplicateTitle(null);
            setSavedMaterialId(null);
          }}
          maxLength={MAX_PASTED_TEXT_LENGTH}
          required
          rows={12}
          aria-describedby="pasted-material-help pasted-material-counter"
          className="min-h-56 w-full resize-y rounded-md border border-input bg-background px-3 py-2 text-sm leading-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
        <p id="pasted-material-help" className="text-xs text-muted-foreground">
          Plain text only. Paragraphs and simple lists are kept; images and
          formatting are not imported.
        </p>
        <p
          id="pasted-material-counter"
          className="text-xs text-muted-foreground"
          role="status"
          aria-live="polite"
          aria-atomic="true"
        >
          {text.length.toLocaleString()} /{" "}
          {MAX_PASTED_TEXT_LENGTH.toLocaleString()} characters ·{" "}
          {remaining.toLocaleString()} remaining
        </p>
      </div>

      <div className="space-y-2 rounded-md border bg-muted/30 p-3 text-xs leading-5 text-muted-foreground">
        <p>
          Don&apos;t paste patient-identifying information. Your text is stored
          privately and sent to the AI provider to create an outline and study
          questions.
        </p>
        <p>
          Situational questions from pasted text use text only; no images are
          included.
        </p>
      </div>

      {duplicateTitle && (
        <div
          className="rounded-md border border-flag/30 bg-flag/5 p-3 text-sm"
          role="alert"
        >
          <p>
            This text matches an existing material, &ldquo;{duplicateTitle}
            &rdquo;. Save another copy anyway?
          </p>
          {isSaving && progressDetail && (
            <ProgressIndicator
              label="Adding pasted material"
              detail={progressDetail}
            />
          )}

          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="mt-2"
            disabled={isSaving}
            onClick={() => setDuplicateTitle(null)}
          >
            Use different text
          </Button>
        </div>
      )}

      {error && (
        <p className="text-sm text-destructive" role="alert">
          {error}
          {savedMaterialId && (
            <>
              {" "}
              <Link
                href={`/library/${savedMaterialId}`}
                className="underline underline-offset-2"
              >
                Open material to resume processing.
              </Link>
            </>
          )}
        </p>
      )}

      <Button
        type="submit"
        disabled={
          isSaving ||
          title.trim().length === 0 ||
          text.trim().length === 0 ||
          remaining < 0
        }
      >
        {isSaving
          ? "Saving and processing..."
          : duplicateTitle
            ? "Save another copy"
            : "Save pasted text"}
      </Button>
    </form>
  );
}
