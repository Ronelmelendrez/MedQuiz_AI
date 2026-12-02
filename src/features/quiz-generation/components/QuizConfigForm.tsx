"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";
import { Checkbox } from "@/shared/ui/checkbox";
import type { Subject, Topic } from "@/features/subjects";
import type { MaterialOutline, OutlineItem } from "@/features/materials";
import type { QuizConfig } from "../schemas/quiz-config";
import { saveQuizConfigAction } from "../actions/saveQuizConfig";
import { startQuizGenerationAction } from "../actions/startGeneration";
import { startExamAction } from "@/features/exam-session";
import { estimateQuizTime } from "../services/quiz-config";

type SourceSection = {
  materialId: string;
  title: string;
};

type QuizConfigFormProps = {
  subjects: Subject[];
  topics: Topic[];
  outlines: Array<MaterialOutline & { materialName: string }>;
  recentConfigs: QuizConfig[];
  initialSubjectId?: string;
  initialTopicId?: string | null;
};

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
      className={`rounded-md border px-3 py-2 text-sm transition-colors ${
        selected
          ? "border-primary bg-primary text-primary-foreground"
          : "border-border bg-card hover:border-primary"
      }`}
    >
      {label}
    </button>
  );
}

export function QuizConfigForm({
  subjects,
  topics,
  outlines,
  recentConfigs,
  initialSubjectId,
  initialTopicId,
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
  const [topicId, setTopicId] = useState<string | null>(defaultTopicId);
  const [difficulty, setDifficulty] = useState<
    "foundational" | "intermediate" | "advanced"
  >("intermediate");
  const [cognitiveLevel, setCognitiveLevel] = useState<
    "recall" | "application" | "analysis"
  >("application");
  const [format, setFormat] = useState<
    "single-best-answer" | "multiple-answer" | "mixed"
  >("single-best-answer");
  const [count, setCount] = useState(20);
  const [sourceMode, setSourceMode] = useState<
    "material-only" | "reference-assisted"
  >("material-only");
  const [vignettes, setVignettes] = useState(true);
  const [explanations, setExplanations] = useState(true);
  const [selectedSections, setSelectedSections] = useState<SourceSection[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [generatedExam, setGeneratedExam] = useState<{
    configId: string;
    jobId: string;
  } | null>(null);
  const [isPending, startTransition] = useTransition();

  const subjectTopics = topics.filter((topic) => topic.subjectId === subjectId);
  const subjectName =
    subjects.find((subject) => subject.id === subjectId)?.name ?? "Any subject";
  const topicName =
    subjectTopics.find((topic) => topic.id === topicId)?.name ?? "All topics";

  const sourceSections = useMemo(
    () =>
      outlines.flatMap((outline) =>
        (outline.items as OutlineItem[])
          .filter((item) => item.selected)
          .map((item) => ({
            materialId: outline.materialId,
            title: item.title,
          })),
      ),
    [outlines],
  );

  function toggleSection(section: SourceSection) {
    setSelectedSections((current) =>
      current.some(
        (item) =>
          item.materialId === section.materialId &&
          item.title === section.title,
      )
        ? current.filter(
            (item) =>
              item.materialId !== section.materialId ||
              item.title !== section.title,
          )
        : [...current, section],
    );
  }

  function saveConfig() {
    setError(null);
    setSuccess(null);
    startTransition(async () => {
      const result = await saveQuizConfigAction({
        name,
        subjectId,
        topicId,
        difficulty,
        cognitiveLevel,
        format,
        count,
        sourceMode,
        vignettes,
        explanations,
        sourceSections: selectedSections,
      });

      if (!result.ok) {
        setError(result.error.message);
        return;
      }

      const generation = await startQuizGenerationAction({
        configId: result.value.id,
      });

      if (!generation.ok) {
        setError(generation.error.message);
        return;
      }

      setSuccess(
        `${generation.value.questionCount}-question quiz generated. You can now start the exam.`,
      );
      setGeneratedExam({
        configId: result.value.id,
        jobId: generation.value.jobId,
      });
    });
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
      <section>
        <div className="mb-6">
          <p className="font-mono text-xs uppercase text-muted-foreground">
            Quiz brief
          </p>
          <h1 className="mt-1 font-heading text-3xl">Generate questions</h1>
        </div>

        <div className="space-y-6">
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
            <legend className="text-sm font-medium">Subject</legend>
            <div className="flex flex-wrap gap-2">
              {subjects.map((subject) => (
                <SegmentedOption
                  key={subject.id}
                  value={subject.id}
                  selected={subjectId === subject.id}
                  onChange={(value) => {
                    setSubjectId(value);
                    setTopicId(
                      topics.find((topic) => topic.subjectId === value)?.id ??
                        null,
                    );
                    setSelectedSections([]);
                  }}
                  label={subject.name}
                />
              ))}
            </div>
          </fieldset>

          <fieldset className="space-y-3">
            <legend className="text-sm font-medium">Topic</legend>
            <div className="flex flex-wrap gap-2">
              <SegmentedOption
                value=""
                selected={topicId === null}
                onChange={() => setTopicId(null)}
                label="All topics"
              />
              {subjectTopics.map((topic) => (
                <SegmentedOption
                  key={topic.id}
                  value={topic.id}
                  selected={topicId === topic.id}
                  onChange={(value) => {
                    setTopicId(value);
                    setSelectedSections([]);
                  }}
                  label={topic.name}
                />
              ))}
            </div>
          </fieldset>

          <fieldset className="space-y-3">
            <legend className="text-sm font-medium">Difficulty</legend>
            <div className="flex flex-wrap gap-2">
              {(["foundational", "intermediate", "advanced"] as const).map(
                (value) => (
                  <SegmentedOption
                    key={value}
                    value={value}
                    selected={difficulty === value}
                    onChange={setDifficulty}
                    label={value.charAt(0).toUpperCase() + value.slice(1)}
                  />
                ),
              )}
            </div>
          </fieldset>

          <fieldset className="space-y-3">
            <legend className="text-sm font-medium">Cognitive level</legend>
            <div className="flex flex-wrap gap-2">
              {(["recall", "application", "analysis"] as const).map((value) => (
                <SegmentedOption
                  key={value}
                  value={value}
                  selected={cognitiveLevel === value}
                  onChange={setCognitiveLevel}
                  label={value.charAt(0).toUpperCase() + value.slice(1)}
                />
              ))}
            </div>
          </fieldset>

          <fieldset className="space-y-3">
            <legend className="text-sm font-medium">Question format</legend>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ["single-best-answer", "Single best answer"],
                  ["multiple-answer", "Multiple answer"],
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
          </fieldset>

          <fieldset className="space-y-3">
            <legend className="text-sm font-medium">Question count</legend>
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

          <fieldset className="space-y-3">
            <legend className="text-sm font-medium">Source mode</legend>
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
          </fieldset>

          <div className="grid gap-3 border-t pt-5 sm:grid-cols-2">
            <label className="flex items-center gap-3 text-sm">
              <Checkbox
                checked={vignettes}
                onCheckedChange={(checked) => setVignettes(checked === true)}
              />
              Clinical vignettes
            </label>
            <label className="flex items-center gap-3 text-sm">
              <Checkbox
                checked={explanations}
                onCheckedChange={(checked) => setExplanations(checked === true)}
              />
              Detailed explanations
            </label>
          </div>

          {sourceSections.length > 0 && (
            <fieldset className="space-y-3">
              <legend className="text-sm font-medium">Source sections</legend>
              <div className="max-h-48 space-y-2 overflow-y-auto rounded-[10px] border p-3">
                {sourceSections.map((section) => {
                  const selected = selectedSections.some(
                    (item) =>
                      item.materialId === section.materialId &&
                      item.title === section.title,
                  );
                  return (
                    <label
                      key={`${section.materialId}-${section.title}`}
                      className="flex items-start gap-3 text-sm"
                    >
                      <Checkbox
                        checked={selected}
                        onCheckedChange={() => toggleSection(section)}
                        className="mt-0.5"
                      />
                      <span>{section.title}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          )}
        </div>
      </section>

      <aside className="lg:border-l lg:pl-8">
        <div className="sticky top-24 rounded-[10px] border bg-card p-5">
          <p className="font-mono text-xs uppercase text-muted-foreground">
            Quiz brief
          </p>
          <dl className="mt-4 space-y-3 text-sm">
            <div>
              <dt className="text-muted-foreground">Subject</dt>
              <dd className="mt-1 font-medium">{subjectName}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Topic</dt>
              <dd className="mt-1 font-medium">{topicName}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Questions</dt>
              <dd className="mt-1 font-mono font-medium">{count}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Estimated time</dt>
              <dd className="mt-1 font-mono font-medium">
                {estimateQuizTime(count, vignettes)}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Sources</dt>
              <dd className="mt-1 font-medium">
                {sourceMode === "material-only"
                  ? "Material only"
                  : "Reference assisted"}
              </dd>
            </div>
          </dl>

          {error && (
            <p className="mt-4 text-sm text-destructive" role="alert">
              {error}
            </p>
          )}
          {success && (
            <p className="mt-4 text-sm text-primary" role="status">
              {success}
            </p>
          )}

          {generatedExam && (
            <Button
              type="button"
              variant="outline"
              className="mt-3 w-full"
              onClick={async () => {
                const result = await startExamAction(
                  generatedExam.configId,
                  generatedExam.jobId,
                );
                if (result.ok) router.push(`/exam/${result.value}`);
              }}
            >
              Start exam
            </Button>
          )}

          <Button
            type="button"
            className="mt-5 w-full"
            disabled={isPending || !subjectId}
            onClick={saveConfig}
          >
            {isPending ? "Saving..." : `Save ${count}-question quiz`}
          </Button>
        </div>

        {recentConfigs.length > 0 && (
          <div className="mt-6">
            <p className="mb-2 text-xs font-semibold uppercase text-muted-foreground">
              Recent briefs
            </p>
            {recentConfigs.slice(0, 3).map((config) => (
              <div key={config.id} className="border-t py-3 text-sm">
                <p className="font-medium">
                  {config.name || `${config.count}-question quiz`}
                </p>
                <p className="mt-1 font-mono text-xs text-muted-foreground">
                  {config.count} · {config.difficulty}
                </p>
              </div>
            ))}
          </div>
        )}
      </aside>
    </div>
  );
}
