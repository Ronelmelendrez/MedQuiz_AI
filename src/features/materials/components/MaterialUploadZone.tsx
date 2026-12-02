"use client";

import { useRef, useState, useTransition } from "react";
import { Upload } from "lucide-react";
import { createClient } from "@/shared/lib/supabase/client";
import { Button } from "@/shared/ui/button";
import { createSignedMaterialUploadAction } from "../actions/createSignedUpload";
import { deleteMaterialAction } from "../actions/deleteMaterial";
import { updateMaterialStatusAction } from "../actions/updateMaterialStatus";
import {
  inferMaterialContentType,
  formatMaterialSize,
  canUploadMaterial,
} from "../services/material";
import type { Material } from "../schemas/material";
import type { MaterialOutline } from "../schemas/outline";
import { OutlineEditor } from "./OutlineEditor";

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
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [stage, setStage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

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

    setStage("Uploading");
    const supabase = createClient();
    const { error: uploadError } = await supabase.storage
      .from("medquiz-materials")
      .uploadToSignedUrl(prepared.value.path, prepared.value.token, file);

    if (uploadError) {
      await updateMaterialStatusAction({
        materialId: prepared.value.materialId,
        status: "failed",
      });
      setError("Upload failed. Please try again.");
      setStage(null);
      return;
    }

    await updateMaterialStatusAction({
      materialId: prepared.value.materialId,
      status: "uploaded",
    });
    setStage("Uploaded");
    window.setTimeout(() => setStage(null), 1200);
  }

  function handleFiles(files: FileList | null) {
    const file = files?.item(0);
    if (!file) return;
    void uploadFile(file);
  }

  function handleDelete(materialId: string) {
    startTransition(async () => {
      const result = await deleteMaterialAction({ materialId });
      if (!result.ok) setError(result.error.message);
    });
  }

  return (
    <section className="mt-8">
      <div className="mb-3">
        <p className="font-mono text-xs uppercase text-muted-foreground">
          Material
        </p>
        <h2 className="mt-1 font-heading text-xl">{topicName}</h2>
      </div>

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
        className={`flex min-h-36 cursor-pointer flex-col items-center justify-center rounded-[10px] border border-dashed px-6 text-center transition-colors ${
          dragging
            ? "border-primary bg-primary/5"
            : "border-border bg-card hover:border-primary"
        }`}
      >
        <Upload className="mb-3 h-5 w-5 text-primary" aria-hidden="true" />
        <p className="font-medium">Drop a PDF, DOCX, or PPTX here</p>
        <p className="mt-1 text-sm text-muted-foreground">Maximum 50 MB</p>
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
        <p className="mt-3 text-sm text-destructive" role="alert">
          {error}
        </p>
      )}

      {materials.length > 0 && (
        <div className="mt-4 overflow-hidden rounded-[10px] border">
          {materials.map((material) => (
            <div
              key={material.id}
              className="border-b px-4 py-3 last:border-b-0"
            >
              <div className="flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="truncate font-medium">{material.fileName}</p>
                  <p className="mt-1 font-mono text-xs text-muted-foreground">
                    {formatMaterialSize(material.byteSize)} · {material.status}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={isPending}
                  onClick={() => handleDelete(material.id)}
                >
                  Remove
                </Button>
              </div>
              <OutlineEditor
                materialId={material.id}
                materialName={material.fileName}
                initialOutline={
                  outlines.find(
                    (outline) => outline.materialId === material.id,
                  ) ?? null
                }
              />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
