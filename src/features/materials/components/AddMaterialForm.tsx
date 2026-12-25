"use client";

import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FileText, Plus, Trash2, Upload } from "lucide-react";
import { createClient } from "@/shared/lib/supabase/client";
import type { Result } from "@/shared/lib/result";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/ui/card";
import { Label } from "@/shared/ui/label";
import { notify } from "@/shared/ui/toast";
import { ProgressIndicator } from "@/shared/ui/progress-indicator";
import { createTextMaterialAction } from "../actions/createTextMaterial";
import { createSignedMaterialUploadAction } from "../actions/createSignedUpload";
import { extractMaterialOutlineAction } from "../actions/extractOutline";
import { processTextMaterialAction } from "../actions/processTextMaterial";
import { updateMaterialStatusAction } from "../actions/updateMaterialStatus";
import { MAX_PASTED_TEXT_LENGTH, MAX_MATERIAL_SIZE } from "../schemas/material";
import {
  formatMaterialSize,
  inferMaterialContentType,
  topicNameFromFileName,
} from "../services/material";

const NEW_TOPIC = "__new_topic__";

type SubjectOption = { id: string; slug: string; name: string };
type TopicOption = { id: string; subjectId: string; name: string };
type FileStatus = "queued" | "uploading" | "processing" | "ready" | "failed";
type FileQueueItem = {
  id: string;
  requestId: string;
  file: File;
  status: FileStatus;
  error: string | null;
  retryable: boolean;
  materialId: string | null;
  jobId: string | null;
};
type TextStatus = "processing" | "ready" | "failed";
type TextResult = {
  status: TextStatus;
  title: string;
  materialId: string;
  jobId: string;
  error: string | null;
};

function getFileValidationError(file: File) {
  if (file.size < 1 || file.size > MAX_MATERIAL_SIZE) {
    return "Files must be between 1 byte and 50 MB.";
  }
  if (!inferMaterialContentType(file.name, file.type)) {
    return "Choose a PDF, DOCX, or PPTX file.";
  }
  return null;
}

function getStatusLabel(status: FileStatus | TextStatus) {
  if (status === "queued") return "Waiting";
  if (status === "uploading") return "Uploading";
  if (status === "processing") return "Processing";
  if (status === "ready") return "Ready to review";
  return "Could not add";
}

export function AddMaterialForm({
  subjects,
  topics,
  initialSubjectId,
  initialTopicId,
  pasteTextEnabled,
  createTopic,
}: {
  subjects: SubjectOption[];
  topics: TopicOption[];
  initialSubjectId: string;
  initialTopicId: string | null;
  pasteTextEnabled: boolean;
  createTopic: (input: {
    subjectId: string;
    name: string;
  }) => Promise<Result<{ id: string }>>;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const topicIdRef = useRef(initialTopicId ?? "");
  const tabRefs = useRef<Record<"upload" | "paste", HTMLButtonElement | null>>({
    upload: null,
    paste: null,
  });
  const [subjectId, setSubjectId] = useState(initialSubjectId);
  const [topicId, setTopicId] = useState(initialTopicId ?? "");
  const [newTopicName, setNewTopicName] = useState("");
  const [activeTab, setActiveTab] = useState<"upload" | "paste">("upload");
  const [files, setFiles] = useState<FileQueueItem[]>([]);
  const [textTitle, setTextTitle] = useState("Pasted notes");
  const [text, setText] = useState("");
  const [textResult, setTextResult] = useState<TextResult | null>(null);
  const [duplicateTitle, setDuplicateTitle] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [progressDetail, setProgressDetail] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const subject = subjects.find((item) => item.id === subjectId);
  const subjectTopics = topics.filter((item) => item.subjectId === subjectId);
  const selectedTopic = subjectTopics.find((item) => item.id === topicId);
  const topicLabel =
    topicId === NEW_TOPIC
      ? newTopicName.trim() || "New topic"
      : selectedTopic?.name || "No topic";
  const queuedFiles = files.filter((item) => item.status === "queued");
  const remainingCharacters = MAX_PASTED_TEXT_LENGTH - text.length;

  useEffect(() => {
    if (initialSubjectId) return;
    const lastSubjectId = window.localStorage.getItem("medquiz:lastSubjectId");
    if (lastSubjectId && subjects.some((item) => item.id === lastSubjectId)) {
      setSubjectId(lastSubjectId);
    } else if (subjects[0]) {
      setSubjectId(subjects[0].id);
    }
  }, [initialSubjectId, subjects]);

  function updateFile(id: string, updates: Partial<FileQueueItem>) {
    setFiles((current) =>
      current.map((item) => (item.id === id ? { ...item, ...updates } : item)),
    );
  }

  function addFiles(fileList: FileList | File[]) {
    const added = Array.from(fileList).map((file) => {
      const error = getFileValidationError(file);
      return {
        id: crypto.randomUUID(),
        requestId: crypto.randomUUID(),
        file,
        status: error ? ("failed" as const) : ("queued" as const),
        error,
        retryable: !error,
        materialId: null,
        jobId: null,
      };
    });
    setFiles((current) => [...current, ...added]);
  }

  async function resolveTopic(
    defaultName: string,
  ): Promise<Result<string | null>> {
    if (!subjectId) {
      return {
        ok: false,
        error: { code: "VALIDATION", message: "Choose a subject first." },
      };
    }
    const currentTopicId = topicIdRef.current;
    if (currentTopicId !== NEW_TOPIC) {
      return { ok: true, value: currentTopicId || null };
    }

    const name = newTopicName.trim() || topicNameFromFileName(defaultName);
    const result = await createTopic({ subjectId, name });
    if (!result.ok) return { ok: false, error: result.error };

    setNewTopicName(name);
    topicIdRef.current = result.value.id;
    setTopicId(result.value.id);
    router.refresh();
    return { ok: true, value: result.value.id };
  }

  async function processFile(
    item: FileQueueItem,
    setStage: (stage: string) => void = () => {},
  ): Promise<string | null> {
    if (!subjectId) {
      updateFile(item.id, {
        status: "failed",
        error: "Choose a subject first.",
        retryable: true,
      });
      return null;
    }

    updateFile(item.id, {
      status: "uploading",
      error: null,
      retryable: true,
    });
    try {
      setStage("Preparing material");
      const resolvedTopic = await resolveTopic(item.file.name);
      if (!resolvedTopic.ok) {
        updateFile(item.id, {
          status: "failed",
          error: resolvedTopic.error.message,
          retryable: true,
        });
        return null;
      }

      const contentType = inferMaterialContentType(
        item.file.name,
        item.file.type,
      );
      if (!contentType) {
        updateFile(item.id, {
          status: "failed",
          error: "Choose a PDF, DOCX, or PPTX file.",
          retryable: false,
        });
        return null;
      }

      const prepared = await createSignedMaterialUploadAction({
        requestId: item.requestId,
        subjectId,
        topicId: resolvedTopic.value,
        fileName: item.file.name,
        contentType,
        byteSize: item.file.size,
      });
      if (!prepared.ok) {
        updateFile(item.id, {
          status: "failed",
          error: prepared.error.message,
          retryable: true,
        });
        return null;
      }
      updateFile(item.id, {
        materialId: prepared.value.materialId,
        jobId: prepared.value.jobId,
      });

      if (!prepared.value.alreadyUploaded) {
        setStage("Uploading file");
        const supabase = createClient();
        const { error: uploadError } = await supabase.storage
          .from("medquiz-materials")
          .uploadToSignedUrl(
            prepared.value.path,
            prepared.value.token,
            item.file,
          );
        if (uploadError) {
          const recorded = await updateMaterialStatusAction({
            materialId: prepared.value.materialId,
            status: "failed",
          });
          updateFile(item.id, {
            status: "failed",
            error: recorded.ok
              ? "Upload failed. Retry this file."
              : `Upload failed. ${recorded.error.message}`,
            retryable: true,
          });
          return null;
        }
      }

      setStage("Processing material");
      updateFile(item.id, { status: "processing" });
      const extracted = await extractMaterialOutlineAction({
        materialId: prepared.value.materialId,
        jobId: prepared.value.jobId,
      });
      if (!extracted.ok) {
        updateFile(item.id, {
          status: "failed",
          error: extracted.error.message,
          retryable: true,
        });
        return null;
      }

      updateFile(item.id, { status: "ready", error: null, retryable: false });
      return prepared.value.materialId;
    } catch {
      updateFile(item.id, {
        status: "failed",
        error: "Could not add this file. Retry it or remove it.",
        retryable: true,
      });
      return null;
    }
  }

  async function submitFiles(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSaving || queuedFiles.length === 0) return;
    setIsSaving(true);
    setFormError(null);
    setProgressDetail(null);
    window.localStorage.setItem("medquiz:lastSubjectId", subjectId);
    try {
      const addedMaterialIds: string[] = [];
      for (const [index, item] of queuedFiles.entries()) {
        setProgressDetail(
          `${index + 1} of ${queuedFiles.length}: ${item.file.name} · Preparing material`,
        );
        const materialId = await processFile(item, (stage) =>
          setProgressDetail(
            `${index + 1} of ${queuedFiles.length}: ${item.file.name} · ${stage}`,
          ),
        );
        if (materialId) addedMaterialIds.push(materialId);
      }
      if (addedMaterialIds.length > 0) {
        const count = addedMaterialIds.length;
        const message = `${count} ${
          count === 1 ? "material" : "materials"
        } added successfully. ${
          count === 1 ? "Review it" : "Review one"
        } before generating a quiz.`;
        const firstMaterialId = addedMaterialIds[0];

        if (count === queuedFiles.length) {
          notify.success(message);
          router.push(`/library/${firstMaterialId}`);
        } else {
          notify.success(message, {
            label: "Review material",
            onClick: () => router.push(`/library/${firstMaterialId}`),
          });
          router.refresh();
        }
      } else {
        router.refresh();
      }
    } finally {
      setIsSaving(false);
      setProgressDetail(null);
    }
  }

  async function processText(allowDuplicate = false) {
    if (isSaving) return;
    setFormError(null);
    if (!subjectId) {
      setFormError("Choose a subject first.");
      return;
    }
    if (!text.trim()) {
      setFormError("Paste some text before saving.");
      return;
    }

    setIsSaving(true);
    setProgressDetail("Preparing pasted material");
    window.localStorage.setItem("medquiz:lastSubjectId", subjectId);
    let resultForRetry: TextResult | null = null;
    try {
      const resolvedTopic = await resolveTopic(textTitle);
      if (!resolvedTopic.ok) {
        setFormError(resolvedTopic.error.message);
        return;
      }

      const created = await createTextMaterialAction({
        subjectId,
        topicId: resolvedTopic.value,
        title: textTitle,
        text,
        allowDuplicate,
      });
      if (!created.ok) {
        setFormError(created.error.message);
        return;
      }
      if (created.value.status === "duplicate") {
        setDuplicateTitle(created.value.existingTitle);
        return;
      }

      setProgressDetail("Processing pasted material");
      const current: TextResult = {
        status: "processing",
        title: textTitle,
        materialId: created.value.materialId,
        jobId: created.value.jobId,
        error: null,
      };
      resultForRetry = current;
      setTextResult(current);
      const processed = await processTextMaterialAction({
        materialId: current.materialId,
        jobId: current.jobId,
      });
      if (!processed.ok) {
        setTextResult({
          ...current,
          status: "failed",
          error: processed.error.message,
        });
        router.refresh();
        return;
      }

      setTextResult({ ...current, status: "ready" });
      setText("");
      setDuplicateTitle(null);
      notify.success(
        "Material added successfully. Review and approve it before generating a quiz.",
      );
      router.push(`/library/${current.materialId}`);
    } catch {
      const errorMessage = "Could not save or process this pasted material.";
      if (resultForRetry) {
        setTextResult({
          ...resultForRetry,
          status: "failed",
          error: errorMessage,
        });
      } else {
        setFormError(`${errorMessage} Please try again.`);
      }
    } finally {
      setIsSaving(false);
      setProgressDetail(null);
    }
  }

  async function retryText() {
    if (!textResult || isSaving) return;
    setIsSaving(true);
    setProgressDetail("Processing pasted material");
    setTextResult({ ...textResult, status: "processing", error: null });
    try {
      const processed = await processTextMaterialAction({
        materialId: textResult.materialId,
        jobId: textResult.jobId,
      });
      if (!processed.ok) {
        setTextResult({
          ...textResult,
          status: "failed",
          error: processed.error.message,
        });
        return;
      }
      setTextResult({ ...textResult, status: "ready", error: null });
      notify.success(
        "Material added successfully. Review and approve it before generating a quiz.",
      );
      router.push(`/library/${textResult.materialId}`);
    } catch {
      setTextResult({
        ...textResult,
        status: "failed",
        error: "Could not process this text. Please retry.",
      });
    } finally {
      setIsSaving(false);
      setProgressDetail(null);
    }
  }

  function handleTabKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    current: "upload" | "paste",
  ) {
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
    if (!next || (next === "paste" && !pasteTextEnabled)) return;
    event.preventDefault();
    setActiveTab(next);
    tabRefs.current[next]?.focus();
  }

  const topicSelectValue = topicId || "";
  const actionLabel = `Add ${
    queuedFiles.length === 1 ? "1 file" : `${queuedFiles.length} files`
  } to ${subject?.name ?? "subject"} / ${topicLabel}`;

  return (
    <section className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Where should this material go?</CardTitle>
          <CardDescription>
            Choose a subject and an existing topic, create a topic, or leave it
            under No topic.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor="material-subject">Subject</Label>
            <select
              id="material-subject"
              required
              value={subjectId}
              disabled={isSaving}
              onChange={(event) => {
                const nextSubjectId = event.target.value;
                setSubjectId(nextSubjectId);
                topicIdRef.current = "";
                setTopicId("");
                setNewTopicName("");
                setFormError(null);
                if (nextSubjectId) {
                  window.localStorage.setItem(
                    "medquiz:lastSubjectId",
                    nextSubjectId,
                  );
                }
              }}
              className="h-10 rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="" disabled>
                Choose a subject
              </option>
              {subjects.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="material-topic">Topic</Label>
            <select
              id="material-topic"
              value={topicSelectValue}
              disabled={!subjectId || isSaving}
              onChange={(event) => {
                topicIdRef.current = event.target.value;
                setTopicId(event.target.value);
                setFormError(null);
              }}
              className="h-10 rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="">No topic</option>
              {subjectTopics.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
              <option value={NEW_TOPIC}>Create a new topic</option>
            </select>
          </div>
          {topicId === NEW_TOPIC && (
            <div className="grid gap-2 sm:col-span-2">
              <Label htmlFor="material-new-topic">New topic name</Label>
              <input
                id="material-new-topic"
                value={newTopicName}
                onChange={(event) => setNewTopicName(event.target.value)}
                maxLength={80}
                disabled={isSaving}
                placeholder="Defaults to the file or text title"
                className="h-10 rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Add a source</CardTitle>
          <CardDescription>
            Upload one or more files, or paste plain text for review and quiz
            generation.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {isSaving && progressDetail && (
            <ProgressIndicator
              label={
                activeTab === "paste"
                  ? "Adding pasted material"
                  : "Adding material"
              }
              detail={progressDetail}
            />
          )}
          <div
            role="tablist"
            aria-label="Material source"
            className="flex border-b"
          >
            {(["upload", "paste"] as const)
              .filter((tab) => tab === "upload" || pasteTextEnabled)
              .map((tab) => (
                <button
                  key={tab}
                  ref={(element) => {
                    tabRefs.current[tab] = element;
                  }}
                  id={`add-material-tab-${tab}`}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === tab}
                  aria-controls={`add-material-panel-${tab}`}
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

          <div
            id="add-material-panel-upload"
            role="tabpanel"
            aria-labelledby="add-material-tab-upload"
            hidden={activeTab !== "upload"}
            className="space-y-5"
          >
            <form
              onSubmit={(event) => void submitFiles(event)}
              className="space-y-4"
            >
              <div
                role="button"
                tabIndex={0}
                aria-label="Choose one or more PDF, DOCX, or PPTX files"
                onClick={() => inputRef.current?.click()}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    inputRef.current?.click();
                  }
                }}
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => {
                  event.preventDefault();
                  addFiles(event.dataTransfer.files);
                }}
                className="flex min-h-36 cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed bg-muted/30 px-6 text-center hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Upload className="mb-3 h-5 w-5 text-primary" aria-hidden />
                <p className="font-medium">Drop files here or choose files</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  PDF, DOCX, or PPTX · Up to 50 MB per file
                </p>
                <input
                  ref={inputRef}
                  type="file"
                  multiple
                  accept=".pdf,.docx,.pptx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.presentationml.presentation"
                  className="hidden"
                  onChange={(event) => {
                    if (event.target.files) addFiles(event.target.files);
                    event.target.value = "";
                  }}
                />
              </div>

              {files.length > 0 && (
                <ul aria-label="Files to add" className="space-y-3">
                  {files.map((item) => (
                    <li
                      key={item.id}
                      className="flex flex-wrap items-center gap-3 rounded-lg border p-3"
                    >
                      <FileText
                        className="h-4 w-4 shrink-0 text-primary"
                        aria-hidden
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">
                          {item.file.name}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {formatMaterialSize(item.file.size)}
                        </p>
                        {item.error && (
                          <p
                            role="alert"
                            className="mt-1 text-xs text-destructive"
                          >
                            {item.error}
                          </p>
                        )}
                      </div>
                      <Badge
                        variant={
                          item.status === "failed" ? "destructive" : "secondary"
                        }
                      >
                        {getStatusLabel(item.status)}
                      </Badge>
                      {item.status === "ready" && item.materialId ? (
                        <Button asChild size="sm" variant="outline">
                          <Link href={`/library/${item.materialId}`}>
                            Review pages
                          </Link>
                        </Button>
                      ) : item.status === "failed" && item.retryable ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={isSaving}
                          onClick={() => {
                            setIsSaving(true);
                            setProgressDetail("Retrying material processing");
                            void processFile(item, setProgressDetail)
                              .then((materialId) => {
                                if (materialId) {
                                  notify.success(
                                    "Material added successfully. Review and approve it before generating a quiz.",
                                  );
                                  router.push(`/library/${materialId}`);
                                }
                              })
                              .finally(() => {
                                setIsSaving(false);
                                setProgressDetail(null);
                              });
                          }}
                        >
                          Retry
                        </Button>
                      ) : item.status === "queued" ||
                        item.status === "failed" ? (
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          aria-label={`Remove ${item.file.name}`}
                          disabled={isSaving}
                          onClick={() =>
                            setFiles((current) =>
                              current.filter((entry) => entry.id !== item.id),
                            )
                          }
                        >
                          <Trash2 />
                        </Button>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}

              {formError && activeTab === "upload" && (
                <p role="alert" className="text-sm text-destructive">
                  {formError}
                </p>
              )}
              <Button
                type="submit"
                disabled={!subjectId || isSaving || queuedFiles.length === 0}
              >
                <Plus />
                {isSaving ? "Adding files..." : actionLabel}
              </Button>
            </form>
          </div>

          {pasteTextEnabled && (
            <div
              id="add-material-panel-paste"
              role="tabpanel"
              aria-labelledby="add-material-tab-paste"
              hidden={activeTab !== "paste"}
              className="space-y-5"
            >
              <div className="grid gap-2">
                <Label htmlFor="pasted-material-title">Title</Label>
                <input
                  id="pasted-material-title"
                  value={textTitle}
                  onChange={(event) => {
                    setTextTitle(event.target.value);
                    setDuplicateTitle(null);
                  }}
                  maxLength={120}
                  required
                  disabled={isSaving}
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
                  }}
                  maxLength={MAX_PASTED_TEXT_LENGTH}
                  rows={12}
                  disabled={isSaving}
                  aria-describedby="pasted-material-help pasted-material-counter"
                  className="min-h-56 w-full resize-y rounded-md border border-input bg-background px-3 py-2 text-sm leading-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
                <p
                  id="pasted-material-help"
                  className="text-xs text-muted-foreground"
                >
                  Plain text only. Paragraphs and simple lists are kept;
                  formatting and images are not imported.
                </p>
                <p
                  id="pasted-material-counter"
                  role="status"
                  aria-live="polite"
                  aria-atomic="true"
                  className="text-xs text-muted-foreground"
                >
                  {text.length.toLocaleString()} /{" "}
                  {MAX_PASTED_TEXT_LENGTH.toLocaleString()} characters ·{" "}
                  {remainingCharacters.toLocaleString()} remaining
                </p>
              </div>
              <div className="space-y-2 rounded-md border bg-muted/30 p-3 text-xs leading-5 text-muted-foreground">
                <p>
                  Don&apos;t paste patient-identifying information. Your text is
                  stored privately and sent to the AI provider to create an
                  outline and study questions.
                </p>
                <p>
                  Situational questions from pasted text use text only; no
                  images are included.
                </p>
              </div>
              {duplicateTitle && (
                <div
                  role="alert"
                  className="rounded-md border border-flag/30 bg-flag/5 p-3 text-sm"
                >
                  <p>
                    This text matches an existing material, “{duplicateTitle}”.
                    Save another copy anyway?
                  </p>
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
                  <Button
                    type="button"
                    size="sm"
                    className="ml-2 mt-2"
                    disabled={isSaving}
                    onClick={() => void processText(true)}
                  >
                    Save another copy
                  </Button>
                </div>
              )}
              {formError && activeTab === "paste" && (
                <p role="alert" className="text-sm text-destructive">
                  {formError}
                </p>
              )}
              <Button
                type="button"
                disabled={
                  !subjectId ||
                  isSaving ||
                  textTitle.trim().length === 0 ||
                  text.trim().length === 0 ||
                  remainingCharacters < 0
                }
                onClick={() => void processText()}
              >
                {isSaving
                  ? "Saving and processing..."
                  : `Add text to ${subject?.name ?? "subject"} / ${topicLabel}`}
              </Button>
              {textResult && (
                <div className="flex flex-wrap items-center gap-3 rounded-lg border p-3">
                  <FileText className="h-4 w-4 text-primary" aria-hidden />
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">
                    {textResult.title}
                  </span>
                  <Badge
                    variant={
                      textResult.status === "failed"
                        ? "destructive"
                        : "secondary"
                    }
                  >
                    {getStatusLabel(textResult.status)}
                  </Badge>
                  {textResult.error && (
                    <p role="alert" className="w-full text-xs text-destructive">
                      {textResult.error}
                    </p>
                  )}
                  {textResult.status === "ready" ? (
                    <Button asChild size="sm" variant="outline">
                      <Link href={`/library/${textResult.materialId}`}>
                        Review pages
                      </Link>
                    </Button>
                  ) : textResult.status === "failed" ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={isSaving}
                      onClick={() => void retryText()}
                    >
                      Retry
                    </Button>
                  ) : null}
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
      <p className="sr-only" aria-live="polite">
        {files.filter((item) => item.status === "ready").length} files ready to
        review.
      </p>
    </section>
  );
}
