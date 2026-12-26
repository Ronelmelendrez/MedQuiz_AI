"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Ban,
  BookOpen,
  CheckCircle2,
  Clock3,
  FileStack,
  ListChecks,
  SlidersHorizontal,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { Checkbox } from "@/shared/ui/checkbox";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/ui/card";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";
import { OrbitLoader } from "@/shared/ui/orbit-loader";
import { cn } from "@/shared/lib/utils";
import { notify } from "@/shared/ui/toast";
import type { Subject, Topic } from "@/features/subjects";
import type {
  Material,
  MaterialOutline,
  OutlineItem,
} from "@/features/materials";
import type { QuizConfig } from "../schemas/quiz-config";
import type { SourceMode } from "@/features/settings";
import { saveQuizConfigAction } from "../actions/saveQuizConfig";
import {
  cancelQuizGenerationAction,
  createQuizGenerationJobAction,
  getQuizGenerationProgressAction,
  processQuizGenerationJobAction,
} from "../actions/startGeneration";
import { startExamAction } from "@/features/exam-session";
import {
  estimateQuizTime,
  getEligibleQuizMaterials,
  toggleTopicSelection,
} from "../services/quiz-config";

type SourceSection = {
  materialId: string;
  title: string;
  scope: "document" | "section";
  sectionId: string | null;
  sectionIndex: number | null;
  pageRangeStart: number | null;
  pageRangeEnd: number | null;
};

type GenerationProgress = {
  jobId: string;
  configId: string;
  status: "queued" | "running" | "completed" | "failed" | "cancelled";
  stage: string;
  produced: number;
  validated: number;
  error: string | null;
  targetCount: number;
};

type QuizConfigFormProps = {
  subjects: Subject[];
  topics: Topic[];
  materials: Material[];
  outlines: Array<MaterialOutline & { materialName: string }>;
  recentConfigs: QuizConfig[];
  initialSubjectId?: string;
  initialTopicId?: string | null;
  initialMaterialId?: string;
  initialSourceMode?: SourceMode;
};

/** Friendly present-tense verb for the orbit loader, from the job stage. */
function generationStatusLabel(stage: string, status: string): string {
  const text = stage.toLowerCase();
  if (status === "queued" || text.includes("waiting")) {
    return "Preparing your quiz";
  }
  if (text.includes("retriev") || text.includes("search")) {
    return "Searching your materials";
  }
  if (text.includes("saving")) {
    return "Saving your quiz";
  }
  if (text.includes("validat")) {
    return "Validating your questions";
  }
  if (text.includes("writing")) {
    return "Writing your questions";
  }
  return "Working on your quiz";
}

function SectionHeading({
  icon: Icon,
  title,
  description,
  trailing,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  trailing?: React.ReactNode;
}) {
  return (
    <CardHeader className="flex-row items-start gap-3 space-y-0">
      <span
        aria-hidden="true"
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-primary"
      >
        <Icon className="h-4 w-4" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="text-base">{title}</CardTitle>
          {trailing}
        </div>
        <CardDescription className="mt-1">{description}</CardDescription>
      </div>
    </CardHeader>
  );
}

function SegmentedOption<T extends string | number>({
  value,
  selected,
  onChange,
  label,
}: {
  value: T;
  selected: boolean;
  onChange: (value: T) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={() => onChange(value)}
      className={cn(
        "min-h-9 rounded-md border px-3 py-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
        selected
          ? "border-primary bg-primary/10 font-medium text-primary"
          : "border-border bg-card hover:border-primary/50 hover:bg-muted/50",
      )}
    >
      {label}
    </button>
  );
}

export function QuizConfigForm({
  subjects,
  topics,
  materials,
  outlines,
  recentConfigs,
  initialSubjectId,
  initialTopicId,
  initialMaterialId,
  initialSourceMode = "material-only",
}: QuizConfigFormProps) {
  const router = useRouter();
  const [name, setName] = useState("");
  const defaultSubjectId =
    subjects.find((subject) => subject.id === initialSubjectId)?.id ??
    subjects[0]?.id ??
    "";
  const [subjectId, setSubjectId] = useState(defaultSubjectId);
  const defaultTopicId =
    initialTopicId === undefined
      ? (topics.find((topic) => topic.subjectId === defaultSubjectId)?.id ??
        null)
      : (topics.find(
          (topic) =>
            topic.id === initialTopicId && topic.subjectId === defaultSubjectId,
        )?.id ?? null);
  const [selectedTopicIds, setSelectedTopicIds] = useState<string[]>(
    defaultTopicId ? [defaultTopicId] : [],
  );
  const [sourceMaterialId, setSourceMaterialId] = useState(initialMaterialId);
  const [difficulty, setDifficulty] = useState<
    "foundational" | "intermediate" | "advanced"
  >("intermediate");
  const [cognitiveLevel, setCognitiveLevel] = useState<
    "recall" | "application" | "analysis"
  >("application");
  const [format, setFormat] = useState<
    "single-best-answer" | "multiple-answer" | "situational" | "mixed"
  >("single-best-answer");
  const [count, setCount] = useState(20);
  const [sourceMode, setSourceMode] = useState<
    "material-only" | "reference-assisted"
  >(initialSourceMode);
  const useVignettes = format === "situational" || format === "mixed";
  const [explanations, setExplanations] = useState(true);
  const [selectedSectionIndex, setSelectedSectionIndex] = useState("");
  const [pageRangeStart, setPageRangeStart] = useState("");
  const [pageRangeEnd, setPageRangeEnd] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [generationProgress, setGenerationProgress] =
    useState<GenerationProgress | null>(null);
  const [isPending, startTransition] = useTransition();
  const [isCancelling, startCancelTransition] = useTransition();

  const subjectTopics = topics.filter((topic) => topic.subjectId === subjectId);
  const studyMaterials = useMemo(
    () => getEligibleQuizMaterials(materials, subjectId, selectedTopicIds),
    [materials, selectedTopicIds, subjectId],
  );
  const effectiveSourceMaterialId = studyMaterials.some(
    (material) => material.id === sourceMaterialId,
  )
    ? sourceMaterialId!
    : "";
  const selectedMaterials = effectiveSourceMaterialId
    ? studyMaterials.filter(
        (material) => material.id === effectiveSourceMaterialId,
      )
    : studyMaterials;
  const selectedMaterial =
    selectedMaterials.length === 1 ? selectedMaterials[0] : undefined;
  const selectedOutline = outlines.find(
    (outline) =>
      outline.materialId === effectiveSourceMaterialId &&
      outline.status === "confirmed",
  );
  const outlineItems =
    (selectedOutline?.items as OutlineItem[] | undefined) ?? [];
  const subjectName =
    subjects.find((subject) => subject.id === subjectId)?.name ?? "Any subject";
  const topicName =
    selectedTopicIds.length === 0
      ? "All topics"
      : subjectTopics
          .filter((topic) => selectedTopicIds.includes(topic.id))
          .map((topic) => topic.name)
          .join(", ");

  const selectedOutlineIndex = selectedSectionIndex
    ? Number(selectedSectionIndex)
    : null;
  const selectedOutlineItem =
    selectedOutlineIndex === null
      ? undefined
      : outlineItems[selectedOutlineIndex];
  const sourceSections: SourceSection[] = selectedMaterials.map((material) => {
    const sectionItem =
      selectedMaterials.length === 1 ? selectedOutlineItem : undefined;
    return {
      materialId: material.id,
      title: sectionItem?.title ?? "Entire document",
      scope: sectionItem ? "section" : "document",
      sectionId: sectionItem?.id ?? null,
      sectionIndex: sectionItem ? selectedOutlineIndex : null,
      pageRangeStart:
        selectedMaterials.length === 1 && pageRangeStart
          ? Number(pageRangeStart)
          : null,
      pageRangeEnd:
        selectedMaterials.length === 1 && pageRangeEnd
          ? Number(pageRangeEnd)
          : null,
    };
  });
  const sourcePreviewSections = sourceSections;
  const usingEntireDocument = sourceSections.every(
    (section) => section.scope === "document",
  );
  const sourceLimitExceeded = sourceSections.length > 100;
  const activeGenerationId =
    generationProgress?.status === "queued" ||
    generationProgress?.status === "running"
      ? generationProgress.jobId
      : null;

  function changeSelectedTopics(nextTopicIds: string[]) {
    setSelectedTopicIds(nextTopicIds);
    setSourceMaterialId(undefined);
    setSelectedSectionIndex("");
    setPageRangeStart("");
    setPageRangeEnd("");

    const selectedTopicNames = subjectTopics
      .filter((topic) => nextTopicIds.includes(topic.id))
      .map((topic) => topic.name);
    const topicSummary =
      selectedTopicNames.length === 0
        ? "all topics"
        : selectedTopicNames.length <= 2
          ? selectedTopicNames.join(" and ")
          : `${selectedTopicNames.slice(0, 2).join(", ")} and ${
              selectedTopicNames.length - 2
            } more`;
    const materialScopeMessage =
      selectedTopicNames.length === 0
        ? "All approved materials for this subject will be used."
        : `All approved materials from ${
            selectedTopicNames.length === 1 ? "this topic" : "these topics"
          } will be used.`;

    notify.info(
      `Quiz source updated: ${topicSummary}. ${materialScopeMessage}`,
    );
  }

  useEffect(() => {
    if (!activeGenerationId) return;

    let isMounted = true;
    const refreshProgress = async () => {
      const result = await getQuizGenerationProgressAction({
        jobId: activeGenerationId,
      });
      if (!isMounted) return;
      if (!result.ok) {
        setError(result.error.message);
        return;
      }

      setGenerationProgress((current) =>
        current?.jobId === activeGenerationId
          ? {
              ...result.value,
              configId: current.configId,
              targetCount: current.targetCount,
            }
          : current,
      );
    };

    void refreshProgress();
    const intervalId = window.setInterval(() => {
      void refreshProgress();
    }, 1200);

    return () => {
      isMounted = false;
      window.clearInterval(intervalId);
    };
  }, [activeGenerationId]);

  function saveConfig() {
    setError(null);
    startTransition(async () => {
      const result = await saveQuizConfigAction({
        name,
        subjectId,
        topicId: selectedTopicIds.length === 1 ? selectedTopicIds[0] : null,
        difficulty,
        cognitiveLevel,
        format,
        count,
        sourceMode,
        vignettes: useVignettes,
        explanations,
        sourceSections,
      });

      if (!result.ok) {
        setError(result.error.message);
        return;
      }

      const savedQuizName = result.value.name.trim() || `${subjectName} quiz`;
      notify.success(`${savedQuizName} saved.`);

      const generation = await createQuizGenerationJobAction({
        configId: result.value.id,
      });

      if (!generation.ok) {
        setError(generation.error.message);
        return;
      }

      const progress: GenerationProgress = {
        ...generation.value,
        configId: result.value.id,
        status: "queued",
        stage: "Waiting to start",
        produced: 0,
        validated: 0,
        error: null,
        targetCount: count,
      };
      setGenerationProgress(progress);

      void processQuizGenerationJobAction({
        jobId: generation.value.jobId,
      })
        .then((jobResult) => {
          if (jobResult.ok) return;
          if (jobResult.error.message === "Generation was cancelled.") return;
          setGenerationProgress((current) =>
            current?.jobId === generation.value.jobId
              ? {
                  ...current,
                  status: "failed",
                  stage: "Generation failed",
                  error: jobResult.error.message,
                }
              : current,
          );
        })
        .catch(() => {
          setGenerationProgress((current) =>
            current?.jobId === generation.value.jobId
              ? {
                  ...current,
                  status: "failed",
                  stage: "Generation failed",
                  error:
                    "The generation request could not be completed. Check your connection and try again.",
                }
              : current,
          );
        });
    });
  }

  function cancelGeneration() {
    if (!generationProgress) return;
    setError(null);
    startCancelTransition(async () => {
      const result = await cancelQuizGenerationAction({
        jobId: generationProgress.jobId,
      });
      if (!result.ok) {
        setError(result.error.message);
        return;
      }
      setGenerationProgress((current) =>
        current?.jobId === result.value.jobId
          ? {
              ...result.value,
              configId: current.configId,
              targetCount: current.targetCount,
            }
          : current,
      );
    });
  }

  return (
    <section className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-primary">
            Build a focused practice set
          </p>
          <h1 className="font-heading text-3xl tracking-tight sm:text-4xl">
            Generate a quiz
          </h1>
          <p className="max-w-lg text-muted-foreground">
            Choose what to study and shape questions around your course
            materials.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button
            type="button"
            disabled={
              isPending ||
              activeGenerationId !== null ||
              !subjectId ||
              sourcePreviewSections.length === 0 ||
              sourceLimitExceeded
            }
            onClick={saveConfig}
          >
            {isPending ? "Preparing quiz..." : `Generate ${count} questions`}
            {!isPending && <ArrowRight />}
          </Button>
          <Button variant="outline" asChild>
            <Link href="/subjects">
              Browse subjects
              <ArrowRight />
            </Link>
          </Button>
        </div>
      </header>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.45fr)_minmax(280px,0.8fr)]">
        <Card className="shadow-sm">
          <SectionHeading
            icon={SlidersHorizontal}
            title="Quiz configuration"
            description="Set the scope and style for this study session."
          />
          <CardContent>
            <fieldset
              disabled={activeGenerationId !== null}
              className="space-y-7 disabled:opacity-70"
            >
              <div className="grid gap-2">
                <Label htmlFor="config-name">Configuration name</Label>
                <Input
                  id="config-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="e.g. Cardiology review"
                  maxLength={80}
                />
              </div>

              <fieldset className="space-y-3">
                <legend className="text-sm font-semibold">Subject</legend>
                {subjects.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {subjects.map((subject) => (
                      <SegmentedOption
                        key={subject.id}
                        value={subject.id}
                        selected={subjectId === subject.id}
                        onChange={(value) => {
                          setSubjectId(value);
                          setSourceMaterialId(undefined);
                          setSelectedSectionIndex("");
                          setPageRangeStart("");
                          setPageRangeEnd("");
                          const firstTopic = topics.find(
                            (topic) => topic.subjectId === value,
                          );
                          setSelectedTopicIds(
                            firstTopic ? [firstTopic.id] : [],
                          );
                        }}
                        label={subject.name}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="rounded-lg border border-dashed bg-muted p-4 text-sm text-muted-foreground">
                    Add a subject in your library before configuring a quiz.
                    <Button
                      asChild
                      size="sm"
                      variant="outline"
                      className="ml-3"
                    >
                      <Link href="/subjects">Open subjects</Link>
                    </Button>
                  </div>
                )}
              </fieldset>

              <fieldset className="space-y-3">
                <legend className="text-sm font-semibold">Topic</legend>
                <p className="text-xs text-muted-foreground">
                  Choose one or more topics, or keep all topics selected.
                </p>
                <div className="flex flex-wrap gap-2">
                  <SegmentedOption
                    value=""
                    selected={selectedTopicIds.length === 0}
                    onChange={() => changeSelectedTopics([])}
                    label="All topics"
                  />
                  {subjectTopics.map((topic) => (
                    <SegmentedOption
                      key={topic.id}
                      value={topic.id}
                      selected={selectedTopicIds.includes(topic.id)}
                      onChange={(value) => {
                        changeSelectedTopics(
                          toggleTopicSelection(selectedTopicIds, value),
                        );
                      }}
                      label={topic.name}
                    />
                  ))}
                </div>
              </fieldset>

              <div className="grid gap-6 border-t pt-6 sm:grid-cols-2">
                <fieldset className="space-y-3">
                  <legend className="text-sm font-semibold">Difficulty</legend>
                  <div className="flex flex-wrap gap-2">
                    {(
                      ["foundational", "intermediate", "advanced"] as const
                    ).map((value) => (
                      <SegmentedOption
                        key={value}
                        value={value}
                        selected={difficulty === value}
                        onChange={setDifficulty}
                        label={value.charAt(0).toUpperCase() + value.slice(1)}
                      />
                    ))}
                  </div>
                </fieldset>

                <fieldset className="space-y-3">
                  <legend className="text-sm font-semibold">
                    Cognitive level
                  </legend>
                  <div className="flex flex-wrap gap-2">
                    {(["recall", "application", "analysis"] as const).map(
                      (value) => (
                        <SegmentedOption
                          key={value}
                          value={value}
                          selected={cognitiveLevel === value}
                          onChange={setCognitiveLevel}
                          label={value.charAt(0).toUpperCase() + value.slice(1)}
                        />
                      ),
                    )}
                  </div>
                </fieldset>

                <fieldset className="space-y-3">
                  <legend className="text-sm font-semibold">
                    Question format
                  </legend>
                  <div className="flex flex-wrap gap-2">
                    {(
                      [
                        ["single-best-answer", "Single best answer"],
                        ["multiple-answer", "Multiple answer"],
                        ["situational", "Situational / Clinical Vignette"],
                        ["mixed", "Mixed"],
                      ] as const
                    ).map(([value, label]) => (
                      <SegmentedOption
                        key={value}
                        value={value}
                        selected={format === value}
                        onChange={setFormat}
                        label={label}
                      />
                    ))}
                  </div>
                  {format === "mixed" && (
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      A balanced mix of standard recall and situational clinical
                      scenarios.
                    </p>
                  )}
                </fieldset>

                <fieldset className="space-y-3">
                  <legend className="text-sm font-semibold">
                    Question count
                  </legend>
                  <div className="flex flex-wrap gap-2">
                    {[10, 20, 30, 50, 100].map((value) => (
                      <SegmentedOption
                        key={value}
                        value={value}
                        selected={count === value}
                        onChange={setCount}
                        label={String(value)}
                      />
                    ))}
                  </div>
                </fieldset>
              </div>

              <fieldset className="space-y-3 border-t pt-6">
                <legend className="text-sm font-semibold">Source mode</legend>
                <div className="flex flex-wrap gap-2">
                  <SegmentedOption
                    value="material-only"
                    selected={sourceMode === "material-only"}
                    onChange={setSourceMode}
                    label="Material only"
                  />
                  <SegmentedOption
                    value="reference-assisted"
                    selected={sourceMode === "reference-assisted"}
                    onChange={setSourceMode}
                    label="Reference assisted"
                  />
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Material only keeps questions grounded in your selected course
                  content. Reference assisted may supplement it with general
                  knowledge.
                </p>
              </fieldset>

              <div className="grid gap-3 border-t pt-5">
                <label className="flex min-h-11 items-center gap-3 rounded-lg border px-3 py-2 text-sm transition-colors hover:bg-muted/50">
                  <Checkbox
                    checked={explanations}
                    onCheckedChange={(checked) =>
                      setExplanations(checked === true)
                    }
                  />
                  Detailed explanations
                </label>
              </div>

              <fieldset className="space-y-4 border-t pt-5">
                <legend className="flex items-center gap-2 text-sm font-semibold">
                  <FileStack
                    aria-hidden="true"
                    className="h-4 w-4 text-primary"
                  />
                  Study source
                </legend>
                {studyMaterials.length > 0 ? (
                  <>
                    {studyMaterials.length > 1 && (
                      <div className="grid gap-2">
                        <Label htmlFor="source-material">
                          Study material scope
                        </Label>
                        <select
                          id="source-material"
                          value={effectiveSourceMaterialId}
                          onChange={(event) => {
                            setSourceMaterialId(event.currentTarget.value);
                            setSelectedSectionIndex("");
                            setPageRangeStart("");
                            setPageRangeEnd("");
                          }}
                          className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <option value="">
                            All {studyMaterials.length} approved materials in
                            the selected topics
                          </option>
                          {studyMaterials.map((material) => (
                            <option key={material.id} value={material.id}>
                              {material.fileName}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {selectedMaterial && (
                      <>
                        <div className="grid gap-2">
                          <Label htmlFor="source-section">
                            Section or chapter
                          </Label>
                          <select
                            id="source-section"
                            value={selectedSectionIndex}
                            onChange={(event) =>
                              setSelectedSectionIndex(event.currentTarget.value)
                            }
                            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            <option value="">Entire document</option>
                            {outlineItems.map((item, index) =>
                              item.selected ? (
                                <option
                                  key={`${item.title}-${index}`}
                                  value={index}
                                >
                                  {item.title}
                                  {item.startPage && item.endPage
                                    ? ` (pp. ${item.startPage}-${item.endPage})`
                                    : ""}
                                </option>
                              ) : null,
                            )}
                          </select>
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2">
                          <div className="grid gap-2">
                            <Label htmlFor="source-page-start">
                              Start page
                            </Label>
                            <Input
                              id="source-page-start"
                              type="number"
                              min={1}
                              max={selectedMaterial.pageCount ?? undefined}
                              step={1}
                              value={pageRangeStart}
                              onChange={(event) =>
                                setPageRangeStart(event.currentTarget.value)
                              }
                              disabled={!selectedMaterial.pageCount}
                              placeholder="Optional"
                            />
                          </div>
                          <div className="grid gap-2">
                            <Label htmlFor="source-page-end">End page</Label>
                            <Input
                              id="source-page-end"
                              type="number"
                              min={1}
                              max={selectedMaterial.pageCount ?? undefined}
                              step={1}
                              value={pageRangeEnd}
                              onChange={(event) =>
                                setPageRangeEnd(event.currentTarget.value)
                              }
                              disabled={!selectedMaterial.pageCount}
                              placeholder="Optional"
                            />
                          </div>
                        </div>
                        <p className="text-xs leading-relaxed text-muted-foreground">
                          Leave the section set to Entire document to use all
                          extracted text. Select a chapter to narrow the source;
                          page limits further restrict either choice.
                          {!selectedMaterial.pageCount &&
                            " Page ranges are unavailable because this file has no page or slide metadata."}
                        </p>
                      </>
                    )}

                    {selectedMaterials.length > 1 && (
                      <p className="rounded-lg border bg-muted/40 p-3 text-sm text-muted-foreground">
                        All {selectedMaterials.length} approved materials from
                        the selected topics will be used in their entirety.
                      </p>
                    )}

                    {sourceLimitExceeded && (
                      <p
                        role="alert"
                        className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
                      >
                        A quiz can use up to 100 materials. Choose fewer topics
                        or select a single material.
                      </p>
                    )}
                  </>
                ) : (
                  <div className="rounded-lg border border-dashed bg-muted p-4 text-sm text-muted-foreground">
                    No approved materials are available for the selected topics.
                    Review materials in your library before generating a quiz.
                    <Button
                      asChild
                      size="sm"
                      variant="outline"
                      className="ml-3"
                    >
                      <Link href="/subjects">Open subjects</Link>
                    </Button>
                  </div>
                )}
              </fieldset>
            </fieldset>
          </CardContent>
        </Card>

        <aside className="space-y-4">
          <Card className="overflow-hidden border-primary/20 shadow-sm">
            <div className="border-b border-primary/10 bg-primary/[0.04] px-4 py-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    aria-hidden="true"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
                  >
                    <BookOpen className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="text-sm font-semibold">Source preview</h2>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Content grounding your questions
                    </p>
                  </div>
                </div>
                <Badge
                  variant="secondary"
                  className="shrink-0 font-mono tabular-nums"
                >
                  {sourcePreviewSections.length}
                </Badge>
              </div>
            </div>
            <CardContent className="space-y-3 p-4">
              {sourcePreviewSections.length > 0 ? (
                <>
                  <p className="text-sm font-medium">
                    {usingEntireDocument && sourcePreviewSections.length > 1
                      ? `Using all ${sourcePreviewSections.length} selected materials`
                      : usingEntireDocument
                        ? "Using the entire document"
                        : "Using the selected section"}
                  </p>
                  <ul className="space-y-2">
                    {sourcePreviewSections.map((section) => {
                      const materialName =
                        materials.find(
                          (material) => material.id === section.materialId,
                        )?.fileName ?? "Source document";
                      return (
                        <li
                          key={`${section.materialId}-${section.title}`}
                          className="rounded-lg border bg-background px-3 py-2.5"
                        >
                          <p className="break-words text-sm font-medium">
                            {section.title}
                          </p>
                          <p className="mt-1 break-words text-xs text-muted-foreground">
                            {materialName}
                          </p>
                          {(section.pageRangeStart !== null ||
                            section.pageRangeEnd !== null) && (
                            <p className="mt-1 text-xs text-muted-foreground">
                              Pages {section.pageRangeStart ?? "1"}–
                              {section.pageRangeEnd ?? "end"}
                            </p>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                  <p className="border-t pt-3 text-xs text-muted-foreground">
                    {usingEntireDocument
                      ? sourcePreviewSections.length > 1
                        ? `Questions will use the full extracted text from all ${sourcePreviewSections.length} materials.`
                        : "Questions will use extracted text from this material."
                      : "Questions will be limited to this section and any selected page range."}
                  </p>
                </>
              ) : (
                <div className="rounded-lg border border-dashed bg-muted/40 px-4 py-5 text-center">
                  <p className="text-sm text-muted-foreground">
                    No outlined source sections are ready yet.
                  </p>
                  <Button asChild size="sm" variant="outline" className="mt-3">
                    <Link href="/subjects">Add study materials</Link>
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="h-fit shadow-sm">
            <SectionHeading
              icon={Sparkles}
              title="Quiz brief"
              description="A live summary of your planned session."
            />
            <CardContent>
              <dl className="divide-y">
                <div className="flex items-start justify-between gap-4 py-3 first:pt-0">
                  <dt className="text-sm text-muted-foreground">Subject</dt>
                  <dd className="text-right text-sm font-medium">
                    {subjectName}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-4 py-3">
                  <dt className="text-sm text-muted-foreground">Topic</dt>
                  <dd className="text-right text-sm font-medium">
                    {topicName}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-4 py-3">
                  <dt className="text-sm text-muted-foreground">Questions</dt>
                  <dd className="font-mono text-sm font-semibold tabular-nums">
                    {count}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-4 py-3">
                  <dt className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Clock3 aria-hidden="true" className="h-4 w-4" />
                    Estimated time
                  </dt>
                  <dd className="font-mono text-sm font-semibold tabular-nums">
                    {estimateQuizTime(count, useVignettes)}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-4 py-3 last:pb-0">
                  <dt className="text-sm text-muted-foreground">Format</dt>
                  <dd className="text-right text-sm font-medium">
                    {format === "single-best-answer"
                      ? "Single best answer"
                      : format === "multiple-answer"
                        ? "Multiple answer"
                        : format === "situational"
                          ? "Situational / Clinical Vignette"
                          : "Mixed"}
                  </dd>
                </div>
              </dl>

              <div className="mt-5 flex flex-wrap gap-2 border-t pt-4">
                <Badge variant="secondary" className="capitalize">
                  {difficulty}
                </Badge>
                <Badge variant="secondary" className="capitalize">
                  {cognitiveLevel}
                </Badge>
                <Badge variant="secondary">
                  {sourceMode === "material-only"
                    ? "Material only"
                    : "Reference assisted"}
                </Badge>
                {useVignettes && (
                  <Badge variant="secondary">Clinical vignettes</Badge>
                )}
                {explanations && (
                  <Badge variant="secondary">Explanations</Badge>
                )}
              </div>

              {error && (
                <p
                  className="mt-4 rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
                  role="alert"
                >
                  {error}
                </p>
              )}

              <Button
                type="button"
                className="mt-4 w-full"
                disabled={
                  isPending ||
                  activeGenerationId !== null ||
                  !subjectId ||
                  sourcePreviewSections.length === 0 ||
                  sourceLimitExceeded
                }
                onClick={saveConfig}
              >
                {isPending
                  ? "Preparing quiz..."
                  : `Generate ${count} questions`}
                {!isPending && <ArrowRight />}
              </Button>
              <p className="mt-3 text-center text-xs text-muted-foreground">
                Your quiz and source materials stay private to your account.
              </p>
            </CardContent>
          </Card>

          {generationProgress && (
            <Card
              className={
                generationProgress.status === "running" ||
                generationProgress.status === "queued"
                  ? "border-primary/40 shadow-md"
                  : "shadow-sm"
              }
            >
              <SectionHeading
                icon={
                  generationProgress.status === "completed"
                    ? CheckCircle2
                    : generationProgress.status === "cancelled"
                      ? Ban
                      : Sparkles
                }
                title={
                  generationProgress.status === "completed"
                    ? "Quiz ready"
                    : generationProgress.status === "failed"
                      ? "Generation stopped"
                      : generationProgress.status === "cancelled"
                        ? "Generation cancelled"
                        : "Generation progress"
                }
                description={generationProgress.stage}
                trailing={
                  <Badge
                    variant={
                      generationProgress.status === "failed"
                        ? "destructive"
                        : "secondary"
                    }
                    className="shrink-0 capitalize"
                  >
                    {generationProgress.status}
                  </Badge>
                }
              />
              <CardContent className="space-y-4">
                {(generationProgress.status === "running" ||
                  generationProgress.status === "queued") && (
                  <div className="flex justify-center pb-2 pt-2">
                    <OrbitLoader
                      size={176}
                      label={generationStatusLabel(
                        generationProgress.stage,
                        generationProgress.status,
                      )}
                    />
                  </div>
                )}
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-md bg-muted/60 p-3">
                    <p className="text-xs text-muted-foreground">
                      Questions written
                    </p>
                    <p className="mt-1 font-mono text-lg font-semibold tabular-nums">
                      {generationProgress.produced} /{" "}
                      {generationProgress.targetCount}
                    </p>
                  </div>
                  <div className="rounded-md bg-muted/60 p-3">
                    <p className="text-xs text-muted-foreground">
                      Questions validated
                    </p>
                    <p className="mt-1 font-mono text-lg font-semibold tabular-nums">
                      {generationProgress.validated} /{" "}
                      {generationProgress.targetCount}
                    </p>
                  </div>
                </div>
                <div
                  role="progressbar"
                  aria-label="Validated quiz questions"
                  aria-valuemin={0}
                  aria-valuemax={generationProgress.targetCount}
                  aria-valuenow={Math.min(
                    generationProgress.validated,
                    generationProgress.targetCount,
                  )}
                  aria-valuetext={`${generationProgress.validated} of ${generationProgress.targetCount} questions validated`}
                  className="h-2 overflow-hidden rounded-full bg-muted"
                >
                  <div
                    aria-hidden="true"
                    className="h-full rounded-full bg-primary transition-[width] duration-200"
                    style={{
                      width: `${Math.min(
                        100,
                        (generationProgress.validated /
                          generationProgress.targetCount) *
                          100,
                      )}%`,
                    }}
                  />
                </div>

                {generationProgress.status === "running" &&
                  generationProgress.validated === 0 && (
                    <p className="text-xs text-muted-foreground" role="status">
                      The current stage is in progress. Counts update as the job
                      writes and validates questions.
                    </p>
                  )}

                {generationProgress.error && (
                  <p
                    className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
                    role="alert"
                  >
                    {generationProgress.error}
                  </p>
                )}

                {generationProgress.status === "running" ||
                generationProgress.status === "queued" ? (
                  <div className="space-y-3">
                    <p className="text-xs text-muted-foreground">
                      Cancelling prevents generated questions from being saved
                      after the current AI request returns.
                    </p>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <Button
                        type="button"
                        variant="outline"
                        disabled={isCancelling}
                        onClick={cancelGeneration}
                      >
                        {isCancelling ? "Cancelling..." : "Cancel generation"}
                      </Button>
                      <Button asChild variant="ghost">
                        <Link href="/dashboard">Continue in background</Link>
                      </Button>
                    </div>
                  </div>
                ) : null}

                {generationProgress.status === "completed" && (
                  <div className="space-y-3">
                    <p className="text-sm text-muted-foreground" role="status">
                      {generationProgress.validated ===
                      generationProgress.targetCount
                        ? "All requested questions passed validation."
                        : `${generationProgress.validated} questions passed validation. You can start with the questions that are ready.`}
                    </p>
                    <Button
                      type="button"
                      className="w-full"
                      onClick={async () => {
                        const result = await startExamAction(
                          generationProgress.configId,
                          generationProgress.jobId,
                        );
                        if (result.ok) {
                          router.push(`/exam/${result.value}`);
                        } else {
                          setError(result.error.message);
                        }
                      }}
                    >
                      Start exam
                      <ArrowRight />
                    </Button>
                  </div>
                )}

                {(generationProgress.status === "failed" ||
                  generationProgress.status === "cancelled") &&
                  generationProgress.validated > 0 && (
                    <Button
                      type="button"
                      variant="outline"
                      className="w-full"
                      onClick={async () => {
                        const result = await startExamAction(
                          generationProgress.configId,
                          generationProgress.jobId,
                        );
                        if (result.ok) {
                          router.push(`/exam/${result.value}`);
                        } else {
                          setError(result.error.message);
                        }
                      }}
                    >
                      Start with {generationProgress.validated} validated
                      questions
                      <ArrowRight />
                    </Button>
                  )}
              </CardContent>
            </Card>
          )}

          {recentConfigs.length > 0 && (
            <Card className="shadow-sm">
              <SectionHeading
                icon={ListChecks}
                title="Recent briefs"
                description="Your saved quiz configurations."
                trailing={
                  <Badge
                    variant="secondary"
                    className="shrink-0 font-mono tabular-nums"
                  >
                    {Math.min(recentConfigs.length, 3)}
                  </Badge>
                }
              />
              <CardContent>
                <ul className="-mx-2 divide-y">
                  {recentConfigs.slice(0, 3).map((config) => (
                    <li
                      key={config.id}
                      className="flex items-center justify-between gap-3 px-2 py-3 first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">
                          {config.name || `${config.count}-question quiz`}
                        </p>
                        <p className="mt-1 font-mono text-xs text-muted-foreground">
                          {config.count} questions · {config.difficulty}
                        </p>
                      </div>
                      <Badge
                        variant="secondary"
                        className="shrink-0 capitalize"
                      >
                        {config.cognitiveLevel}
                      </Badge>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
        </aside>
      </div>
    </section>
  );
}
