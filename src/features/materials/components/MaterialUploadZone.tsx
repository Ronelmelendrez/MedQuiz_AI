"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, FileText, Plus, Trash2, Upload } from "lucide-react";
import { createClient } from "@/shared/lib/supabase/client";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { Label } from "@/shared/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/ui/card";
import { cn } from "@/shared/lib/utils";
import { notify } from "@/shared/ui/toast";
import { ProgressIndicator } from "@/shared/ui/progress-indicator";
import { createSignedMaterialUploadAction } from "../actions/createSignedUpload";
import { deleteMaterialAction } from "../actions/deleteMaterial";
import { extractMaterialOutlineAction } from "../actions/extractOutline";
import { updateMaterialStatusAction } from "../actions/updateMaterialStatus";
import { PasteTextForm } from "./PasteTextForm";
import {
  inferMaterialContentType,
  formatMaterialSize,
  canUploadMaterial,
  topicNameFromFileName,
} from "../services/material";
import type { Material } from "../schemas/material";
import type { MaterialOutline } from "../schemas/outline";
import type { Result } from "@/shared/lib/result";

type MaterialUploadZoneProps = {
  topicId: string;
  topicName: string;
  materials: Material[];
  outlines: MaterialOutline[];
  subjectId?: string;
  subjectSlug?: string;
  topics?: Array<{ id: string; name: string }>;
  pasteTextEnabled?: boolean;
  linkOnly?: boolean;
  showTopicPicker?: boolean;
  createTopic?: (input: {
    subjectId: string;
    name: string;
  }) => Promise<Result<{ id: string }>>;
};

export function MaterialUploadZone({
  topicId,
  topicName,
  materials,
  outlines,
  subjectId,
  subjectSlug,
  topics,
  pasteTextEnabled = false,
  linkOnly = false,
  showTopicPicker = false,
  createTopic,
}: MaterialUploadZoneProps) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const tabRefs = useRef<Record<"upload" | "paste", HTMLButtonElement | null>>({
    upload: null,
    paste: null,
  });
  const [dragging, setDragging] = useState(false);
  const [activeTab, setActiveTab] = useState<"upload" | "paste">("upload");
  const [stage, setStage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [materialToDelete, setMaterialToDelete] = useState<Material | null>(
    null,
  );
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [selectedTopicId, setSelectedTopicId] = useState(
    topicId || topics?.[0]?.id || (linkOnly ? "__no_topic__" : "__new_topic__"),
  );
  const [newTopicName, setNewTopicName] = useState("");

  const isNewTopic = selectedTopicId === "__new_topic__";
  const isNoTopic = selectedTopicId === "__no_topic__";
  const effectiveTopicId = isNewTopic ? "" : isNoTopic ? null : selectedTopicId;
  const selectedTopicName =
    topics?.find((topic) => topic.id === selectedTopicId)?.name ??
    (isNewTopic
      ? newTopicName || "New topic"
      : isNoTopic
        ? "No topic"
        : topicName);
  const visibleMaterials = materials.filter(
    (material) => material.topicId === effectiveTopicId,
  );
  const visibleOutlines = outlines.filter((outline) =>
    visibleMaterials.some((material) => material.id === outline.materialId),
  );

  useEffect(() => {
    if (
      topics &&
      selectedTopicId !== "__new_topic__" &&
      selectedTopicId !== "__no_topic__" &&
      !topics.some((topic) => topic.id === selectedTopicId)
    ) {
      setSelectedTopicId(
        topics[0]?.id ?? (linkOnly ? "__no_topic__" : "__new_topic__"),
      );
    }
  }, [linkOnly, selectedTopicId, topics]);

  async function resolvePasteTopic(title: string): Promise<Result<string>> {
    if (subjectId && isNewTopic && createTopic) {
      const name = newTopicName.trim() || topicNameFromFileName(title);
      setStage("Creating topic");
      try {
        const createdTopic = await createTopic({ subjectId, name });
        if (!createdTopic.ok) return createdTopic;
        setSelectedTopicId(createdTopic.value.id);
        router.refresh();
        return { ok: true, value: createdTopic.value.id };
      } catch {
        return {
          ok: false,
          error: {
            code: "INTERNAL",
            message: "Could not create the topic. Please try again.",
          },
        };
      } finally {
        setStage(null);
      }
    }

    if (!effectiveTopicId) {
      return {
        ok: false,
        error: {
          code: "VALIDATION",
          message: "Choose a topic before saving pasted text.",
        },
      };
    }
    return { ok: true, value: effectiveTopicId };
  }

  function handleTabKeyDown(
    event: React.KeyboardEvent<HTMLButtonElement>,
    current: "upload" | "paste",
  ) {
    if (!pasteTextEnabled) return;
    const next =
      event.key === "ArrowRight" || event.key === "ArrowDown"
        ? current === "upload"
          ? "paste"
          : "upload"
        : event.key === "ArrowLeft" || event.key === "ArrowUp"
          ? current === "paste"
            ? "upload"
            : "paste"
          : null;
    if (!next) return;
    event.preventDefault();
    setActiveTab(next);
    tabRefs.current[next]?.focus();
  }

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

  const addMaterialParams = new URLSearchParams();
  if (subjectSlug) addMaterialParams.set("subject", subjectSlug);
  if (isNoTopic) addMaterialParams.set("topic", "none");
  else if (effectiveTopicId) addMaterialParams.set("topic", effectiveTopicId);
  const addMaterialQuery = addMaterialParams.toString();
  const addMaterialHref = addMaterialQuery
    ? `/materials/new?${addMaterialQuery}`
    : "/materials/new";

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

    let uploadTopicId = effectiveTopicId;
    if (subjectId && isNewTopic && createTopic) {
      const name = newTopicName.trim() || topicNameFromFileName(file.name);
      setNewTopicName(name);
      setStage("Creating topic");
      let createdTopic: Awaited<ReturnType<typeof createTopic>>;
      try {
        createdTopic = await createTopic({ subjectId, name });
      } catch {
        setError("Could not create the topic. Please try again.");
        setStage(null);
        return;
      }

      if (!createdTopic.ok) {
        setError(createdTopic.error.message);
        setStage(null);
        return;
      }
      uploadTopicId = createdTopic.value.id;
      setSelectedTopicId(uploadTopicId);
      router.refresh();
    }

    if (!uploadTopicId) {
      setError("Choose a topic before uploading.");
      setStage(null);
      return;
    }

    setStage("Preparing signed upload");

    const prepared = await createSignedMaterialUploadAction({
      requestId: crypto.randomUUID(),
      subjectId: subjectId ?? "",
      topicId: uploadTopicId,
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

    notify.success(
      "Material added successfully. Review and approve it before generating a quiz.",
    );
    router.push(`/library/${prepared.value.materialId}`);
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
              <CardTitle className="text-base">{selectedTopicName}</CardTitle>
              <Badge variant="secondary" className="shrink-0 font-mono">
                {visibleMaterials.length}{" "}
                {visibleMaterials.length === 1 ? "material" : "materials"}
              </Badge>
            </div>
            <CardDescription className="mt-1">
              Add and organize materials for this selection.
            </CardDescription>
            {linkOnly && (
              <Button asChild size="sm" variant="outline" className="mt-3">
                <Link href={addMaterialHref}>
                  <Plus />
                  Add material
                </Link>
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {subjectId && topics && showTopicPicker && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="upload-topic">Topic</Label>
                <select
                  id="upload-topic"
                  value={selectedTopicId}
                  onChange={(event) => {
                    setSelectedTopicId(event.target.value);
                    setError(null);
                  }}
                  className="h-9 rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <option value="__no_topic__">No topic</option>
                  {topics.map((topic) => (
                    <option key={topic.id} value={topic.id}>
                      {topic.name}
                    </option>
                  ))}
                  {!linkOnly && (
                    <option value="__new_topic__">Create a new topic</option>
                  )}
                </select>
              </div>
              {isNewTopic && (
                <div className="grid gap-2">
                  <Label htmlFor="upload-new-topic-name">New topic name</Label>
                  <input
                    id="upload-new-topic-name"
                    value={newTopicName}
                    onChange={(event) => setNewTopicName(event.target.value)}
                    maxLength={80}
                    placeholder="Defaults to the selected file name"
                    className="h-9 rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                </div>
              )}
            </div>
          )}
          {!linkOnly && (
            <>
              {pasteTextEnabled && (
                <div
                  role="tablist"
                  aria-label="Add material"
                  className="flex border-b"
                >
                  {(["upload", "paste"] as const).map((tab) => (
                    <button
                      key={tab}
                      ref={(element) => {
                        tabRefs.current[tab] = element;
                      }}
                      id={`material-tab-${tab}`}
                      type="button"
                      role="tab"
                      aria-selected={activeTab === tab}
                      aria-controls={`material-panel-${tab}`}
                      tabIndex={activeTab === tab ? 0 : -1}
                      onClick={() => setActiveTab(tab)}
                      onKeyDown={(event) => handleTabKeyDown(event, tab)}
                      className={`min-h-10 border-b-2 px-4 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                        activeTab === tab
                          ? "border-primary text-primary"
                          : "border-transparent text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {tab === "upload" ? "Upload file" : "Paste text"}
                    </button>
                  ))}
                </div>
              )}

              <div
                id="material-panel-upload"
                role={pasteTextEnabled ? "tabpanel" : undefined}
                aria-labelledby={
                  pasteTextEnabled ? "material-tab-upload" : undefined
                }
                tabIndex={pasteTextEnabled ? 0 : undefined}
                hidden={pasteTextEnabled && activeTab !== "upload"}
              >
                <div
                  role="button"
                  tabIndex={0}
                  aria-label={`Upload material for ${selectedTopicName}`}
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
                    <ProgressIndicator
                      label="Adding material"
                      detail={stage}
                      className="mt-4 w-full text-left"
                    />
                  )}
                  <input
                    ref={inputRef}
                    type="file"
                    accept=".pdf,.docx,.pptx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.presentationml.presentation"
                    className="hidden"
                    onChange={(event) => handleFiles(event.target.files)}
                  />
                </div>
              </div>

              {pasteTextEnabled && (
                <div
                  id="material-panel-paste"
                  role="tabpanel"
                  aria-labelledby="material-tab-paste"
                  tabIndex={0}
                  hidden={activeTab !== "paste"}
                >
                  <PasteTextForm
                    subjectId={subjectId ?? ""}
                    defaultTitle={topicName}
                    resolveTopic={resolvePasteTopic}
                  />
                </div>
              )}

              {error && (
                <p className="text-sm text-destructive" role="alert">
                  {error}
                </p>
              )}
            </>
          )}

          {visibleMaterials.length > 0 ? (
            <ul className="space-y-3">
              {visibleMaterials.map((material) => {
                const outline = visibleOutlines.find(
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
                      {material.sourceType === "text" && (
                        <Badge variant="outline">Pasted text</Badge>
                      )}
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
              No materials have been added to this topic.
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
