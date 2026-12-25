"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Check,
  ChevronLeft,
  ChevronRight,
  Save,
} from "lucide-react";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/ui/card";
import { notify } from "@/shared/ui/toast";
import type { Material, MaterialPage } from "../schemas/material";
import { reviewMaterialPageAction } from "../actions/reviewMaterialPage";
import { getMaterialReviewSuccessToastMessage } from "../services/material";

type MaterialReaderProps = {
  materialId: string;
  sourceType: Material["sourceType"];
  materialReviewStatus: "pending" | "needs_correction" | "approved";
  pages: MaterialPage[];
};

function getEffectiveText(page: MaterialPage) {
  return page.correctedText ?? page.originalText ?? "";
}

function getReviewLabel(status: MaterialPage["reviewStatus"]) {
  if (status === "approved") return "Approved";
  if (status === "needs_correction") return "Needs correction";
  return "Pending review";
}

export function MaterialReader({
  materialId,
  sourceType,
  materialReviewStatus,
  pages,
}: MaterialReaderProps) {
  const router = useRouter();
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [draftText, setDraftText] = useState(() =>
    pages[0] ? getEffectiveText(pages[0]) : "",
  );
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const page = pages[selectedIndex];
  const effectiveText = page ? getEffectiveText(page) : "";
  const isDirty = draftText !== effectiveText;
  const approvedCount = useMemo(
    () =>
      pages.filter((sourcePage) => sourcePage.reviewStatus === "approved")
        .length,
    [pages],
  );
  const isPageReviewable = page?.extractionStatus === "completed";
  const canApprovePage =
    isPageReviewable &&
    (page?.visualAnalysisStatus === "completed" ||
      page?.visualAnalysisStatus === "not_required");
  const hasLowOcrConfidence =
    sourceType === "file" &&
    page?.extractionMethod === "ocr" &&
    page.confidence !== null &&
    page.confidence < 0.7;

  useEffect(() => {
    setSelectedIndex((current) =>
      Math.min(current, Math.max(0, pages.length - 1)),
    );
  }, [pages.length]);

  useEffect(() => {
    setDraftText(effectiveText);
    setMessage(null);
    setError(null);
  }, [page?.id, effectiveText]);

  function save(reviewStatus: "pending" | "needs_correction" | "approved") {
    if (!page || !isPageReviewable || (reviewStatus !== "pending" && isDirty)) {
      return;
    }

    setMessage(null);
    setError(null);
    startTransition(async () => {
      const result = await reviewMaterialPageAction({
        materialId,
        pageId: page.id,
        correctedText: draftText,
        reviewStatus,
      });
      if (!result.ok) {
        setError(result.error.message);
        return;
      }

      const successToastMessage = getMaterialReviewSuccessToastMessage(
        result.value,
      );
      if (successToastMessage) notify.success(successToastMessage);

      if (result.value.revisionCreated) {
        setMessage(
          "Correction saved as a new revision. The current active material remains unchanged until this revision is approved.",
        );
      } else if (result.value.activated) {
        setMessage(
          "All pages are approved. This material revision is now active.",
        );
      } else if (result.value.reviewStatus === "pending" && isDirty) {
        setMessage(
          "Correction saved. Review the updated page before approving it.",
        );
      } else if (result.value.reviewStatus === "approved") {
        setMessage("Page approved.");
      } else if (result.value.reviewStatus === "needs_correction") {
        setMessage("Page marked as needing correction.");
      } else {
        setMessage("Page review saved.");
      }

      router.refresh();
    });
  }

  function selectPage(index: number) {
    if (isDirty || index < 0 || index >= pages.length) return;
    setSelectedIndex(index);
  }

  return (
    <Card className="shadow-sm">
      <CardHeader className="flex-row items-start gap-3 space-y-0">
        <span
          aria-hidden="true"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
        >
          <Check className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-lg">
              {sourceType === "text"
                ? "Review and approve pasted text"
                : "Read and approve extracted pages"}
            </CardTitle>
            <Badge
              variant={
                approvedCount === pages.length && pages.length > 0
                  ? "default"
                  : "secondary"
              }
            >
              {approvedCount} of {pages.length} approved
            </Badge>
          </div>
          <CardDescription className="mt-1">
            {sourceType === "text"
              ? "Check each virtual section, correct text when needed, and approve it before it can be used to generate quizzes."
              : "Check each extracted page, correct text when needed, and approve it before its content can be used to generate quizzes."}
          </CardDescription>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {materialReviewStatus === "approved" &&
          pages.some(
            (sourcePage) => sourcePage.reviewStatus !== "approved",
          ) && (
            <p className="rounded-md border border-primary/20 bg-primary/5 p-3 text-sm text-muted-foreground">
              A newer revision is awaiting review. Quiz generation continues to
              use the current approved material until this revision is approved.
            </p>
          )}
        {pages.length === 0 ? (
          <p className="rounded-lg border border-dashed bg-muted/30 px-5 py-8 text-center text-sm text-muted-foreground">
            Page text will appear here after document extraction completes.
          </p>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/30 p-3">
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label="Previous page"
                  onClick={() => selectPage(selectedIndex - 1)}
                  disabled={isPending || isDirty || selectedIndex === 0}
                >
                  <ChevronLeft />
                </Button>
                <span className="min-w-24 text-center text-sm font-medium">
                  {sourceType === "text" ? "Section" : "Page"}{" "}
                  {page?.pageNumber ?? page?.sourceIndex} of {pages.length}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label="Next page"
                  onClick={() => selectPage(selectedIndex + 1)}
                  disabled={
                    isPending || isDirty || selectedIndex === pages.length - 1
                  }
                >
                  <ChevronRight />
                </Button>
                <Badge variant="outline" className="capitalize">
                  {sourceType === "text"
                    ? "Pasted text"
                    : (page?.extractionMethod?.replace("_", " ") ??
                      "No extraction")}
                </Badge>
              </div>
              {page && (
                <Badge
                  variant={
                    page.reviewStatus === "approved" ? "default" : "secondary"
                  }
                  className="capitalize"
                >
                  {getReviewLabel(page.reviewStatus)}
                </Badge>
              )}
            </div>

            {hasLowOcrConfidence && page && (
              <p className="flex items-start gap-2 rounded-md border border-flag/30 bg-flag/5 p-3 text-sm text-flag">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  Low OCR confidence ({Math.round((page.confidence ?? 0) * 100)}
                  %). Carefully compare this text with the original document
                  before approval.
                </span>
              </p>
            )}

            {sourceType === "file" &&
              page &&
              page.visualAnalysisStatus !== "not_required" && (
                <section className="space-y-2 rounded-lg border bg-muted/20 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-medium">Visual analysis</h3>
                    <Badge
                      variant={
                        page.visualAnalysisStatus === "completed"
                          ? "secondary"
                          : "outline"
                      }
                      className="capitalize"
                    >
                      {page.visualAnalysisStatus.replace("_", " ")}
                    </Badge>
                  </div>
                  {page.visualAnalysisText ? (
                    <p className="whitespace-pre-wrap text-sm leading-6 text-muted-foreground">
                      {page.visualAnalysisText}
                    </p>
                  ) : page.visualAnalysisStatus === "completed" ? (
                    <p className="text-sm text-muted-foreground">
                      No meaningful educational visual content was identified.
                    </p>
                  ) : (
                    <p className="text-sm text-flag">
                      {page.visualAnalysisError ??
                        "Visual analysis must finish before this page can be approved."}
                    </p>
                  )}
                  {page.visualAnalysisProvider && page.visualAnalysisModel && (
                    <p className="font-mono text-xs text-muted-foreground">
                      {page.visualAnalysisProvider} · {page.visualAnalysisModel}
                    </p>
                  )}
                </section>
              )}

            {!isPageReviewable ? (
              <p className="rounded-md border border-flag/30 bg-flag/5 p-3 text-sm text-flag">
                Text extraction did not complete for this page. Reprocess the
                material before approving it.
              </p>
            ) : (
              <div className="space-y-3">
                <label
                  htmlFor="material-page-text"
                  className="text-sm font-medium"
                >
                  {sourceType === "text"
                    ? "Pasted text section"
                    : "Extracted text"}
                </label>
                <textarea
                  id="material-page-text"
                  aria-label="Extracted page text"
                  value={draftText}
                  onChange={(event) => {
                    setDraftText(event.target.value);
                    setMessage(null);
                    setError(null);
                  }}
                  maxLength={250000}
                  rows={14}
                  disabled={isPending}
                  className="flex min-h-64 w-full resize-y rounded-md border border-input bg-background px-3 py-2 text-sm leading-6 shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                />
                {page?.correctedText !== null &&
                  page?.correctedText !== undefined && (
                    <details className="rounded-md border px-3 py-2">
                      <summary className="cursor-pointer text-sm font-medium">
                        Show original extracted text
                      </summary>
                      <pre className="mt-3 whitespace-pre-wrap break-words text-xs leading-5 text-muted-foreground">
                        {page.originalText}
                      </pre>
                    </details>
                  )}
              </div>
            )}

            {sourceType === "text" &&
              materialReviewStatus === "approved" &&
              isDirty && (
                <p className="rounded-md border border-flag/30 bg-flag/5 p-3 text-sm text-flag">
                  Saving this edit creates a new material revision. Existing
                  quiz questions keep their stored quoted passages; the edited
                  text becomes active only after review and approval.
                </p>
              )}

            {error && (
              <p
                className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
                role="alert"
              >
                {error}
              </p>
            )}
            {message && (
              <p
                className="rounded-md border bg-muted/40 p-3 text-sm"
                role="status"
              >
                {message}
              </p>
            )}

            {isPageReviewable && (
              <div className="flex flex-col gap-2 border-t pt-4 sm:flex-row sm:justify-end">
                {isDirty && (
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => setDraftText(effectiveText)}
                    disabled={isPending}
                  >
                    Discard edits
                  </Button>
                )}
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => save("pending")}
                  disabled={isPending || !isDirty}
                >
                  <Save />
                  {isPending ? "Saving..." : "Save correction"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => save("needs_correction")}
                  disabled={
                    isPending ||
                    isDirty ||
                    page?.reviewStatus === "needs_correction"
                  }
                >
                  Mark needs correction
                </Button>
                <Button
                  type="button"
                  onClick={() => save("approved")}
                  disabled={
                    isPending ||
                    isDirty ||
                    !canApprovePage ||
                    page?.reviewStatus === "approved"
                  }
                >
                  <Check />
                  Approve page
                </Button>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
