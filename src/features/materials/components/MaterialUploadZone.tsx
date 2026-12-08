"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, FileText, Trash2, Upload } from "lucide-react";
import { createClient } from "@/shared/lib/supabase/client";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/ui/card";
import { cn } from "@/shared/lib/utils";
import { notify } from "@/shared/ui/toast";
import { createSignedMaterialUploadAction } from "../actions/createSignedUpload";
import { deleteMaterialAction } from "../actions/deleteMaterial";
import { extractMaterialOutlineAction } from "../actions/extractOutline";
import { updateMaterialStatusAction } from "../actions/updateMaterialStatus";
import {
  inferMaterialContentType,
  formatMaterialSize,
  canUploadMaterial,
} from "../services/material";
import type { Material } from "../schemas/material";
import type { MaterialOutline } from "../schemas/outline";

type MaterialUploadZoneProps = {
  topicId: string;
  topicName: string;
  materials: Material[];
  outlines: MaterialOutline[];
};

export function MaterialUploadZone({
  topicId,
  topicName,
  materials,
  outlines,
}: MaterialUploadZoneProps) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [stage, setStage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [materialToDelete, setMaterialToDelete] = useState<Material | null>(
    null,
  );
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  function getStatusClassName(
    status: Material["status"],
    reviewStatus: Material["reviewStatus"],
  ) {
    if (status === "ready" && reviewStatus !== "approved") {
      return "bg-flag/10 text-flag";
    }
    if (status === "ready") return "bg-correct/10 text-correct";
    if (status === "failed") return "bg-destructive/10 text-destructive";
    if (status === "parsing") return "bg-flag/10 text-flag";
    return "bg-muted text-muted-foreground";
  }

  async function uploadFile(file: File) {
    setError(null);

    if (!canUploadMaterial(file.size)) {
      setError("Files must be 50 MB or smaller.");
      return;
    }

    const contentType = inferMaterialContentType(file.name, file.type);
    if (!contentType) {
      setError("Choose a PDF, DOCX, or PPTX file.");
      return;
    }

    setStage("Preparing signed upload");

    const prepared = await createSignedMaterialUploadAction({
      requestId: crypto.randomUUID(),
      topicId,
      fileName: file.name,
      contentType,
      byteSize: file.size,
    });

    if (!prepared.ok) {
      setError(prepared.error.message);
      setStage(null);
      return;
    }

    if (!prepared.value.alreadyUploaded) {
      setStage("Uploading");
      const supabase = createClient();
      const { error: uploadError } = await supabase.storage
        .from("medquiz-materials")
        .uploadToSignedUrl(prepared.value.path, prepared.value.token, file);

      if (uploadError) {
        const failed = await updateMaterialStatusAction({
          materialId: prepared.value.materialId,
          status: "failed",
        });
        setError(
          failed.ok
            ? "Upload failed. Please try again."
            : `Upload failed. ${failed.error.message}`,
        );
        setStage(null);
        router.refresh();
        return;
      }
    }

    setStage("Extracting text, analyzing visuals, and creating outline");

    const extracted = await extractMaterialOutlineAction({
      materialId: prepared.value.materialId,
      jobId: prepared.value.jobId,
    });
    if (!extracted.ok) {
      setError(extracted.error.message);
      setStage(null);
      router.refresh();
      return;
    }

    setStage("Extracted · page review required");
    router.refresh();
    window.setTimeout(() => setStage(null), 2500);
  }

  function handleFiles(files: FileList | null) {
    const file = files?.item(0);
    if (!file) return;
    void uploadFile(file);
  }

  async function confirmDelete() {
    if (!materialToDelete || isDeleting) return;

    setIsDeleting(true);
    setDeleteError(null);
    try {
      const result = await deleteMaterialAction({
        materialId: materialToDelete.id,
      });

      if (!result.ok) {
        setDeleteError(result.error.message);
        return;
      }

      notify.success(`${materialToDelete.fileName} deleted.`);
      setMaterialToDelete(null);
      router.refresh();
    } catch {
      setDeleteError("Could not delete the material. Please try again.");
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <section id="topic-materials" className="scroll-mt-24">
      <Card className="shadow-sm">
        <CardHeader className="flex-row items-start gap-3 space-y-0">
          <span
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-primary"
          >
            <FileText className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-3">
              <CardTitle className="text-base">{topicName}</CardTitle>
              <Badge variant="secondary" className="shrink-0 font-mono">
                {materials.length} {materials.length === 1 ? "file" : "files"}
              </Badge>
            </div>
            <CardDescription className="mt-1">
              Upload and organize source material for this topic.
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div
            role="button"
            tabIndex={0}
            aria-label={`Upload material for ${topicName}`}
            onClick={() => inputRef.current?.click()}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                inputRef.current?.click();
              }
            }}
            onDragEnter={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragOver={(event) => event.preventDefault()}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragging(false);
              handleFiles(event.dataTransfer.files);
            }}
            className={cn(
              "flex min-h-36 cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed px-6 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              dragging
                ? "border-primary bg-primary/5"
                : "border-border bg-muted/30 hover:border-primary hover:bg-muted/50",
            )}
          >
            <span
              aria-hidden="true"
              className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-card text-primary shadow-sm"
            >
              <Upload className="h-4 w-4" />
            </span>
            <p className="font-medium">Drop a PDF, DOCX, or PPTX here</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Or select a file · Maximum 50 MB
            </p>
            {stage && (
              <p className="mt-3 font-mono text-xs text-primary" role="status">
                {stage}
              </p>
            )}
            <input
              ref={inputRef}
              type="file"
              accept=".pdf,.docx,.pptx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.presentationml.presentation"
              className="hidden"
              onChange={(event) => handleFiles(event.target.files)}
            />
          </div>

          {error && (
            <p className="text-sm text-destructive" role="alert">
              {error}
            </p>
          )}

          {materials.length > 0 ? (
            <ul className="space-y-3">
              {materials.map((material) => {
                const outline = outlines.find(
                  (item) => item.materialId === material.id,
                );
                const selectedCount =
                  outline?.items.filter((item) => item.selected).length ?? 0;
                const statusLabel =
                  material.status === "ready" &&
                  material.reviewStatus !== "approved"
                    ? "Review required"
                    : material.status;

                return (
                  <li
                    key={material.id}
                    className="rounded-lg border bg-card p-4"
                  >
                    <div className="flex flex-wrap items-center gap-3">
                      <span
                        aria-hidden="true"
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-primary"
                      >
                        <FileText className="h-4 w-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">
                          {material.fileName}
                        </p>
                        <p className="mt-1 font-mono text-xs text-muted-foreground">
                          {formatMaterialSize(material.byteSize)}
                        </p>
                      </div>
                      <Badge
                        variant="secondary"
                        className={cn(
                          "shrink-0 capitalize",
                          getStatusClassName(
                            material.status,
                            material.reviewStatus,
                          ),
                        )}
                      >
                        {statusLabel}
                      </Badge>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setDeleteError(null);
                          setMaterialToDelete(material);
                        }}
                      >
                        <Trash2 />
                        Delete
                      </Button>
                    </div>
                    <div className="mt-4 flex flex-col gap-3 border-t pt-3 sm:flex-row sm:items-center sm:justify-between">
                      <p className="text-xs text-muted-foreground">
                        {outline
                          ? `${selectedCount} of ${outline.items.length} sections selected · ${outline.status}`
                          : "No topic outline reviewed yet"}
                        {material.reviewStatus !== "approved" &&
                          " · page review required before quiz generation"}
                      </p>
                      <Button asChild size="sm" variant="outline">
                        <Link href={`/library/${material.id}`}>
                          {outline ? "Review outline" : "Create topic outline"}
                          <ArrowRight />
                        </Link>
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">
              No source files have been added to this topic.
            </p>
          )}
        </CardContent>
      </Card>
      {materialToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-material-title"
            aria-describedby="delete-material-description"
            className="w-full max-w-md rounded-xl border bg-background p-6 shadow-xl"
          >
            <h2 id="delete-material-title" className="text-lg font-semibold">
              Delete this material?
            </h2>
            <p
              id="delete-material-description"
              className="mt-2 text-sm text-muted-foreground"
            >
              &ldquo;{materialToDelete.fileName}&rdquo; and its generated
              outline will be permanently deleted. This cannot be undone.
            </p>
            {deleteError && (
              <p className="mt-4 text-sm text-destructive" role="alert">
                {deleteError}
              </p>
            )}
            <div className="mt-6 flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={isDeleting}
                onClick={() => setMaterialToDelete(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={isDeleting}
                onClick={() => void confirmDelete()}
              >
                <Trash2 />
                {isDeleting ? "Deleting..." : "Delete material"}
              </Button>
            </div>
          </section>
        </div>
      )}
    </section>
  );
}
