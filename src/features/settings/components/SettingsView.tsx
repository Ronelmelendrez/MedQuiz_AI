"use client";

import Image from "next/image";
import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Check,
  CircleHelp,
  Database,
  FileText,
  LoaderCircle,
  LockKeyhole,
  Mail,
  MonitorSmartphone,
  Save,
  Settings2,
  ShieldCheck,
  Trash2,
  UserRound,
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
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";
import { cn } from "@/shared/lib/utils";
import { notify } from "@/shared/ui/toast";
import { createClient } from "@/shared/lib/supabase/client";
import { log } from "@/shared/lib/logger";
import {
  advancePrivacyDeletionJobAction,
  retryPrivacyDeletionJobAction,
  savePreferencesAction,
  startPrivacyDeletionAction,
} from "../actions/settingsActions";
import type {
  PrivacyDeletionProgress,
  PrivacyDeletionScope,
  SettingsData,
  SourceMode,
} from "../schemas/settings";

const MATERIALS_PER_PAGE = 10;

function formatBytes(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function safeAvatarUrl(value: string | null) {
  return value && /^https?:\/\//i.test(value) ? value : null;
}

function deletionStageLabel(stage: PrivacyDeletionProgress["stage"]) {
  const labels: Record<PrivacyDeletionProgress["stage"], string> = {
    delete_storage: "Removing stored files",
    redact_material_questions: "Removing generated question content",
    delete_material: "Removing material records",
    delete_configs: "Removing quiz configurations and attempts",
    delete_materials: "Removing materials and extracted content",
    delete_topics: "Removing custom topics",
    delete_subjects: "Removing custom subjects",
    reset_profile: "Clearing profile preferences",
    delete_account: "Deleting sign-in account",
    completed: "Deletion complete",
  };
  return labels[stage];
}

function ConfirmationField({
  id,
  value,
  onChange,
  disabled,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>Type DELETE to confirm</Label>
      <Input
        id={id}
        autoComplete="off"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        className="max-w-sm"
        aria-describedby={`${id}-hint`}
      />
      <p id={`${id}-hint`} className="text-xs text-muted-foreground">
        This action cannot be undone.
      </p>
    </div>
  );
}

export function SettingsView({
  initialData,
  account,
}: {
  initialData: SettingsData;
  account: {
    email: string | null;
    name: string | null;
    avatarUrl: string | null;
  };
}) {
  const router = useRouter();
  const [sourceMode, setSourceMode] = useState(initialData.defaultSourceMode);
  const [sourceSaving, setSourceSaving] = useState(false);
  const [revokingOtherSessions, setRevokingOtherSessions] = useState(false);
  const [activeJob, setActiveJob] = useState(initialData.deletionJob);
  const [processing, setProcessing] = useState(false);
  const [pageError, setPageError] = useState<string | null>(null);
  const [fileConfirmations, setFileConfirmations] = useState<
    Record<string, string>
  >({});
  const [materialSearch, setMaterialSearch] = useState("");
  const [materialPage, setMaterialPage] = useState(1);
  const [studyConfirmation, setStudyConfirmation] = useState("");
  const [accountConfirmation, setAccountConfirmation] = useState("");
  const [retryConfirmation, setRetryConfirmation] = useState("");

  const normalizedMaterialSearch = materialSearch.trim().toLowerCase();
  const filteredMaterials = initialData.summary.materials.filter((material) =>
    material.fileName.toLowerCase().includes(normalizedMaterialSearch),
  );
  const totalMaterialPages = Math.ceil(
    filteredMaterials.length / MATERIALS_PER_PAGE,
  );
  const currentMaterialPage = Math.min(
    materialPage,
    Math.max(totalMaterialPages, 1),
  );
  const visibleMaterials = filteredMaterials.slice(
    (currentMaterialPage - 1) * MATERIALS_PER_PAGE,
    currentMaterialPage * MATERIALS_PER_PAGE,
  );
  const firstVisibleMaterial =
    filteredMaterials.length === 0
      ? 0
      : (currentMaterialPage - 1) * MATERIALS_PER_PAGE + 1;
  const lastVisibleMaterial = Math.min(
    currentMaterialPage * MATERIALS_PER_PAGE,
    filteredMaterials.length,
  );

  async function signOutOtherDevices() {
    setRevokingOtherSessions(true);
    try {
      const { error } = await createClient().auth.signOut({ scope: "others" });
      if (error) {
        log("error", "auth.sign-out-other-sessions-failed", {
          code: error.code ?? "UNKNOWN",
        });
        notify.error("Could not sign out other devices. Please try again.");
        return;
      }

      notify.success("Signed out from other devices.");
    } catch (error) {
      log("error", "auth.sign-out-other-sessions-failed", {
        code:
          typeof error === "object" &&
          error !== null &&
          "code" in error &&
          typeof error.code === "string"
            ? error.code
            : "UNKNOWN",
      });
      notify.error("Could not sign out other devices. Please try again.");
    } finally {
      setRevokingOtherSessions(false);
    }
  }

  const hasOpenJob = activeJob !== null && activeJob.status !== "completed";
  const blocksNewDeletion = hasOpenJob;

  async function saveSourcePreference() {
    setPageError(null);
    setSourceSaving(true);
    const result = await savePreferencesAction({
      defaultSourceMode: sourceMode,
    });
    setSourceSaving(false);
    if (!result.ok) {
      setPageError(result.error.message);
      return;
    }
    notify.success("Default source mode saved.");
    router.refresh();
  }

  async function runDeletionJob(jobId: string, scope: PrivacyDeletionScope) {
    setProcessing(true);
    setPageError(null);
    let completed = false;
    let accountDeleted = false;
    let stopped = false;

    try {
      for (let step = 0; step < 250; step += 1) {
        const result = await advancePrivacyDeletionJobAction({ jobId });
        if (!result.ok) {
          setPageError(result.error.message);
          stopped = true;
          break;
        }

        setActiveJob(result.value);
        if (result.value.status === "failed") {
          setPageError(
            result.value.error ??
              "The deletion job stopped. Retry it to continue safely.",
          );
          stopped = true;
          break;
        }
        if (result.value.status === "completed") {
          completed = true;
          accountDeleted = result.value.scope === "account";
          break;
        }
      }

      if (!completed && !stopped) {
        setPageError(
          "The job is still in progress. Continue it here or return to Settings later.",
        );
      }
    } finally {
      setProcessing(false);
    }

    if (accountDeleted) {
      router.replace("/auth/login?accountDeleted=1");
      return;
    }
    if (completed) {
      notify.success(
        scope === "material" ? "Source file deleted." : "Study data deleted.",
      );
      router.refresh();
    }
  }

  async function startDeletion(
    scope: PrivacyDeletionScope,
    confirmation: string,
    materialId?: string,
  ) {
    setPageError(null);
    const result = await startPrivacyDeletionAction({
      scope,
      confirmation,
      ...(materialId ? { materialId } : {}),
    });
    if (!result.ok) {
      setPageError(result.error.message);
      return;
    }

    setActiveJob(result.value);
    setStudyConfirmation("");
    setAccountConfirmation("");
    if (materialId) {
      setFileConfirmations((current) => ({ ...current, [materialId]: "" }));
    }
    await runDeletionJob(result.value.id, scope);
  }

  async function retryDeletion(job: PrivacyDeletionProgress) {
    setPageError(null);
    const result = await retryPrivacyDeletionJobAction({
      jobId: job.id,
      confirmation: retryConfirmation,
    });
    if (!result.ok) {
      setPageError(result.error.message);
      return;
    }

    setActiveJob(result.value);
    setRetryConfirmation("");
    await runDeletionJob(job.id, job.scope);
  }

  return (
    <section className="space-y-6">
      <header className="space-y-2">
        <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-primary">
          Account preferences
        </p>
        <h1 className="font-heading text-3xl tracking-tight sm:text-4xl">
          Settings &amp; privacy
        </h1>
        <p className="max-w-2xl text-muted-foreground">
          Choose how new quizzes use your sources, and review or remove your
          stored study data.
        </p>
      </header>

      <Card className="shadow-sm">
        <CardHeader>
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-primary">
              <UserRound className="h-4 w-4" />
            </span>
            <div>
              <CardTitle className="text-base">Account</CardTitle>
              <CardDescription className="mt-1">
                Your signed-in MedQuiz AI identity.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-4">
            {safeAvatarUrl(account.avatarUrl) ? (
              <Image
                src={safeAvatarUrl(account.avatarUrl) ?? ""}
                alt={`${account.name?.trim() || account.email || "User"} profile avatar`}
                width={56}
                height={56}
                unoptimized
                className="h-14 w-14 shrink-0 rounded-full object-cover"
              />
            ) : (
              <span
                aria-hidden="true"
                className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-primary text-lg font-semibold text-primary-foreground"
              >
                {(account.name ?? account.email ?? "U")
                  .trim()
                  .charAt(0)
                  .toUpperCase()}
              </span>
            )}
            <div className="min-w-0">
              {account.name && (
                <p className="truncate font-medium">{account.name}</p>
              )}
              <p className="flex min-w-0 items-center gap-2 text-sm text-muted-foreground">
                <Mail className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{account.email ?? "Signed in"}</span>
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="shadow-sm">
        <CardHeader>
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-primary">
              <MonitorSmartphone className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <CardTitle className="text-base">Session controls</CardTitle>
              <CardDescription className="mt-1">
                Stay signed in on this device and revoke sessions on other
                devices when needed.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-muted-foreground">
            This device stays signed in. Other devices will need to sign in
            again.
          </p>
          <Button
            type="button"
            variant="outline"
            onClick={() => void signOutOtherDevices()}
            disabled={revokingOtherSessions}
            aria-busy={revokingOtherSessions || undefined}
          >
            {revokingOtherSessions ? (
              <LoaderCircle className="animate-spin" />
            ) : (
              <MonitorSmartphone />
            )}
            {revokingOtherSessions
              ? "Signing out other devices..."
              : "Sign out other devices"}
          </Button>
        </CardContent>
      </Card>

      {pageError && (
        <p
          className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
          role="alert"
        >
          {pageError}
        </p>
      )}

      <Card className="shadow-sm">
        <CardHeader>
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-primary">
              <Settings2 className="h-4 w-4" />
            </span>
            <div>
              <CardTitle className="text-base">Quiz defaults</CardTitle>
              <CardDescription className="mt-1">
                This preference is selected when you create a new quiz. You can
                still change it for each quiz.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <fieldset className="grid gap-3 sm:grid-cols-2">
            <legend className="sr-only">Default quiz source mode</legend>
            {(
              [
                {
                  value: "material-only",
                  title: "Material only",
                  description:
                    "Generate questions from your uploaded and reviewed study material.",
                },
                {
                  value: "reference-assisted",
                  title: "Reference assisted",
                  description:
                    "Use your material with additional trusted reference context.",
                },
              ] satisfies Array<{
                value: SourceMode;
                title: string;
                description: string;
              }>
            ).map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={sourceMode === option.value}
                onClick={() => {
                  setSourceMode(option.value);
                }}
                className={cn(
                  "rounded-lg border p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  sourceMode === option.value
                    ? "border-primary bg-primary/5"
                    : "hover:border-primary/50 hover:bg-muted/40",
                )}
              >
                <span className="flex items-center justify-between gap-3">
                  <span className="font-medium">{option.title}</span>
                  {sourceMode === option.value && (
                    <Check className="h-4 w-4 text-primary" />
                  )}
                </span>
                <span className="mt-1 block text-sm leading-5 text-muted-foreground">
                  {option.description}
                </span>
              </button>
            ))}
          </fieldset>
          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="button"
              onClick={saveSourcePreference}
              disabled={
                sourceSaving || sourceMode === initialData.defaultSourceMode
              }
            >
              {sourceSaving ? (
                <LoaderCircle className="animate-spin" />
              ) : (
                <Save />
              )}
              Save preference
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card className="shadow-sm">
        <CardHeader>
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-primary">
              <Database className="h-4 w-4" />
            </span>
            <div>
              <CardTitle className="text-base">Your study data</CardTitle>
              <CardDescription className="mt-1">
                Counts are refreshed when this page loads. Storage files are
                removed before their database records.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              ["Materials", initialData.summary.materialCount],
              ["Stored files", initialData.summary.storageObjectCount],
              ["Outlines", initialData.summary.outlineCount],
              ["Extracted chunks", initialData.summary.chunkCount],
              ["Generated questions", initialData.summary.questionCount],
              ["Quiz configurations", initialData.summary.quizCount],
              ["Exam attempts", initialData.summary.attemptCount],
              ["Custom topics", initialData.summary.customTopicCount],
              ["Question reports", initialData.summary.reportCount],
            ].map(([label, count]) => (
              <div key={label} className="rounded-lg bg-muted/50 p-3">
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="mt-1 font-mono text-xl font-semibold tabular-nums">
                  {count}
                </dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>

      {activeJob && (
        <Card
          className={cn(
            "shadow-sm",
            activeJob.status === "failed" && "border-destructive/40",
          )}
        >
          <CardContent className="space-y-3 p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-semibold">Deletion job</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {deletionStageLabel(activeJob.stage)} ·{" "}
                  {activeJob.filesDeleted} of {activeJob.totalFiles} files
                  removed
                </p>
              </div>
              <Badge
                variant={
                  activeJob.status === "failed" ? "destructive" : "secondary"
                }
                className="capitalize"
              >
                {activeJob.status}
              </Badge>
            </div>
            {activeJob.error && (
              <p className="text-sm text-destructive" role="alert">
                {activeJob.error}
              </p>
            )}
            {activeJob.status === "failed" ? (
              <div className="space-y-3 border-t pt-3">
                <ConfirmationField
                  id="retry-deletion-confirmation"
                  value={retryConfirmation}
                  onChange={setRetryConfirmation}
                  disabled={processing}
                />
                <Button
                  type="button"
                  variant="destructive"
                  disabled={processing || retryConfirmation !== "DELETE"}
                  onClick={() => void retryDeletion(activeJob)}
                >
                  {processing && <LoaderCircle className="animate-spin" />}
                  Retry deletion
                </Button>
              </div>
            ) : (
              <Button
                type="button"
                variant="outline"
                disabled={processing}
                onClick={() =>
                  void runDeletionJob(activeJob.id, activeJob.scope)
                }
              >
                {processing ? (
                  <LoaderCircle className="animate-spin" />
                ) : (
                  <Trash2 />
                )}
                {processing ? "Processing..." : "Continue deletion"}
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      <section id="materials" className="scroll-mt-24 space-y-3">
        <div>
          <h2 className="text-lg font-semibold">Delete an individual file</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            The file, outline, extracted text, and generated question content
            derived from it will be removed. Existing exam scores and dates are
            retained; affected history items are labeled “Source deleted.”
          </p>
        </div>
        {initialData.summary.materials.length > 0 ? (
          <>
            <Input
              type="search"
              aria-label="Search uploaded files"
              placeholder="Search by file name"
              value={materialSearch}
              onChange={(event) => {
                setMaterialSearch(event.target.value);
                setMaterialPage(1);
              }}
              className="max-w-md"
            />
            {visibleMaterials.length > 0 ? (
              <ul className="space-y-3">
                {visibleMaterials.map((material) => (
                  <li key={material.id} id={`material-${material.id}`}>
                    <Card className="shadow-sm">
                      <CardContent className="space-y-4 p-4 sm:p-5">
                        <div className="flex flex-wrap items-start gap-3">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-primary">
                            <FileText className="h-4 w-4" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="break-all font-medium">
                              {material.fileName}
                            </p>
                            <p className="mt-1 text-xs text-muted-foreground">
                              {formatBytes(material.byteSize)} ·{" "}
                              {new Date(
                                material.createdAt,
                              ).toLocaleDateString()}{" "}
                              ·{" "}
                              {material.hasOutline ? "1 outline" : "No outline"}{" "}
                              · {material.chunkCount} extracted chunks ·{" "}
                              {material.questionCount} questions
                            </p>
                          </div>
                        </div>
                        <div className="flex flex-col gap-3 border-t pt-3 sm:flex-row sm:items-end sm:justify-between">
                          <ConfirmationField
                            id={`delete-file-${material.id}`}
                            value={fileConfirmations[material.id] ?? ""}
                            onChange={(value) =>
                              setFileConfirmations((current) => ({
                                ...current,
                                [material.id]: value,
                              }))
                            }
                            disabled={processing || blocksNewDeletion}
                          />
                          <Button
                            type="button"
                            variant="destructive"
                            disabled={
                              processing ||
                              blocksNewDeletion ||
                              fileConfirmations[material.id] !== "DELETE"
                            }
                            onClick={() =>
                              void startDeletion(
                                "material",
                                fileConfirmations[material.id] ?? "",
                                material.id,
                              )
                            }
                          >
                            <Trash2 />
                            Delete file
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  </li>
                ))}
              </ul>
            ) : (
              <Card className="shadow-sm">
                <CardContent className="p-5 text-sm text-muted-foreground">
                  No uploaded files match your search.
                </CardContent>
              </Card>
            )}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-muted-foreground" aria-live="polite">
                {filteredMaterials.length === 0
                  ? "0 matching files"
                  : `Showing ${firstVisibleMaterial}-${lastVisibleMaterial} of ${filteredMaterials.length} files`}
              </p>
              {totalMaterialPages > 1 && (
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={currentMaterialPage === 1}
                    onClick={() =>
                      setMaterialPage((page) => Math.max(1, page - 1))
                    }
                  >
                    Previous
                  </Button>
                  <span className="text-sm text-muted-foreground">
                    Page {currentMaterialPage} of {totalMaterialPages}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={currentMaterialPage === totalMaterialPages}
                    onClick={() =>
                      setMaterialPage((page) =>
                        Math.min(totalMaterialPages, page + 1),
                      )
                    }
                  >
                    Next
                  </Button>
                </div>
              )}
            </div>
          </>
        ) : (
          <Card className="shadow-sm">
            <CardContent className="p-5 text-sm text-muted-foreground">
              You have no uploaded source files.
            </CardContent>
          </Card>
        )}
      </section>

      <Card className="border-destructive/30 shadow-sm">
        <CardHeader>
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-destructive/10 text-destructive">
              <Trash2 className="h-4 w-4" />
            </span>
            <div>
              <CardTitle className="text-base">
                Delete all my study data
              </CardTitle>
              <CardDescription className="mt-1">
                Keep your sign-in account and a minimal profile, but remove the
                study data listed above.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            This removes all materials and extracted content, quiz
            configurations, generated questions, sessions and answers, custom
            topics, reports, and saved preferences. It starts immediately and
            cannot be undone.
          </p>
          <ConfirmationField
            id="delete-study-data-confirmation"
            value={studyConfirmation}
            onChange={setStudyConfirmation}
            disabled={processing || blocksNewDeletion}
          />
          <Button
            type="button"
            variant="destructive"
            disabled={
              processing || blocksNewDeletion || studyConfirmation !== "DELETE"
            }
            onClick={() => void startDeletion("study_data", studyConfirmation)}
          >
            <Trash2 />
            Delete all study data
          </Button>
        </CardContent>
      </Card>

      <Card className="border-destructive/50 shadow-sm">
        <CardHeader>
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-destructive/10 text-destructive">
              <AlertTriangle className="h-4 w-4" />
            </span>
            <div>
              <CardTitle className="text-base">Delete my account</CardTitle>
              <CardDescription className="mt-1">
                Permanently remove all study data, your profile, and your
                sign-in account.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Account deletion starts immediately with no grace period. You will
            be signed out and cannot restore this account or its data.
          </p>
          <ConfirmationField
            id="delete-account-confirmation"
            value={accountConfirmation}
            onChange={setAccountConfirmation}
            disabled={processing || blocksNewDeletion}
          />
          <Button
            type="button"
            variant="destructive"
            disabled={
              processing ||
              blocksNewDeletion ||
              accountConfirmation !== "DELETE"
            }
            onClick={() => void startDeletion("account", accountConfirmation)}
          >
            <Trash2 />
            Delete account permanently
          </Button>
        </CardContent>
      </Card>

      <Card className="shadow-sm">
        <CardHeader>
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-primary">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <div>
              <CardTitle className="text-base">
                Deletion and privacy notes
              </CardTitle>
              <CardDescription className="mt-1">
                Important limits on data removal and retention.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-3 text-sm text-muted-foreground">
          <p className="flex gap-2">
            <LockKeyhole className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            Deleting a source scrubs question text, choices, explanations, and
            citations. Minimal question metadata is retained only to preserve
            existing scores and topic accuracy; related question reports are
            deleted.
          </p>
          <p className="flex gap-2">
            <CircleHelp className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            Deleted data may remain in backups until those backups expire under
            their normal retention schedule.
          </p>
          <p className="flex gap-2">
            <CircleHelp className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            Material text already sent to an AI provider is governed by that
            provider’s retention and data-use policies; deleting it here cannot
            remove copies retained by the provider.
          </p>
          <p className="flex gap-2">
            <Database className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            Deletions run as resumable server-side batches. If interrupted,
            return to this page to continue or retry the job.
          </p>
        </CardContent>
      </Card>
    </section>
  );
}
