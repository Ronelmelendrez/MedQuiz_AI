"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  BookOpen,
  FileText,
  FolderOpen,
  LibraryBig,
  Plus,
  type LucideIcon,
} from "lucide-react";
import { createTopicAction } from "../actions/createTopic";
import type { Subject, Topic } from "../schemas/subject";
import { MaterialUploadZone } from "@/features/materials";
import type { Material, MaterialOutline } from "@/features/materials";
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
import { useRouter } from "next/navigation";

type LibraryViewProps = {
  subjects: Subject[];
  topics: Topic[];
  materials: Material[];
  outlines: MaterialOutline[];
  initialSubjectId?: string;
  showUploadGuide?: boolean;
};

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

function LibraryStat({
  label,
  value,
  detail,
  icon: Icon,
}: {
  label: string;
  value: number;
  detail: string;
  icon: LucideIcon;
}) {
  return (
    <Card className="shadow-sm transition-shadow duration-200 hover:shadow-md">
      <CardContent className="p-5">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-medium text-muted-foreground">{label}</p>
          <span
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-primary"
          >
            <Icon className="h-4 w-4" />
          </span>
        </div>
        <p className="mt-3 font-mono text-3xl font-semibold tabular-nums tracking-tight">
          {value}
        </p>
        <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
          {detail}
        </p>
      </CardContent>
    </Card>
  );
}

function EmptyState({
  icon: Icon,
  message,
}: {
  icon: LucideIcon;
  message: string;
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed bg-muted px-6 py-8 text-center">
      <span
        aria-hidden="true"
        className="flex h-10 w-10 items-center justify-center rounded-full bg-card text-primary shadow-sm"
      >
        <Icon className="h-5 w-5" />
      </span>
      <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
        {message}
      </p>
    </div>
  );
}

export function LibraryView({
  subjects,
  topics,
  materials,
  outlines,
  initialSubjectId,
  showUploadGuide = false,
}: LibraryViewProps) {
  const router = useRouter();
  const defaultSubjectId =
    subjects.find((subject) => subject.id === initialSubjectId)?.id ??
    subjects[0]?.id ??
    "";
  const [selectedSubjectId, setSelectedSubjectId] = useState(defaultSubjectId);
  const [selectedTopicId, setSelectedTopicId] = useState(
    topics.find((topic) => topic.subjectId === defaultSubjectId)?.id ?? "",
  );
  const [topicName, setTopicName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const selectedSubject =
    subjects.find((subject) => subject.id === selectedSubjectId) ?? null;
  const subjectTopics = topics.filter(
    (topic) => topic.subjectId === selectedSubjectId,
  );
  const selectedTopic =
    subjectTopics.find((topic) => topic.id === selectedTopicId) ??
    subjectTopics[0] ??
    null;
  const selectedTopicMaterials = selectedTopic
    ? materials.filter((material) => material.topicId === selectedTopic.id)
    : materials.filter(
        (material) =>
          material.subjectId === selectedSubjectId && material.topicId === null,
      );
  const materialCounts = new Map<string | null, number>();
  for (const material of materials) {
    materialCounts.set(
      material.topicId,
      (materialCounts.get(material.topicId) ?? 0) + 1,
    );
  }
  const readyMaterials = materials.filter(
    (material) => material.status === "ready",
  ).length;

  function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    startTransition(async () => {
      const result = await createTopicAction({
        subjectId: selectedSubjectId,
        name: topicName,
      });

      if (!result.ok) {
        setError(result.error.message);
        return;
      }

      setTopicName("");
      setSelectedTopicId(result.value.id);
      router.refresh();
    });
  }

  return (
    <section className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-primary">
            Your study materials
          </p>
          <h1 className="font-heading text-3xl tracking-tight sm:text-4xl">
            Library
          </h1>
          <p className="max-w-lg text-muted-foreground">
            Organize subjects, topics, and the course materials you study from.
          </p>
        </div>
        <Button asChild>
          <Link href="/generate">
            Generate a quiz
            <ArrowRight />
          </Link>
        </Button>
      </header>

      {showUploadGuide && (
        <Card className="border-primary/20 bg-primary/[0.03] shadow-sm">
          <CardContent className="flex flex-col gap-2 pt-5 sm:flex-row sm:items-start sm:gap-4">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <FileText className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="space-y-1">
              <h2 className="text-sm font-semibold">
                Add your first study file
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {selectedTopic
                  ? `Upload your notes or course material to ${selectedTopic.name}. Once it is ready, generate a quiz from it.`
                  : `Create a topic under ${selectedSubject?.name ?? "your subject"} below, then upload your notes or course material. When processing finishes, generate your first quiz.`}
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <LibraryStat
          label="Subjects"
          value={subjects.length}
          detail="Available in your library"
          icon={LibraryBig}
        />
        <LibraryStat
          label="Topics"
          value={topics.length}
          detail="Your study areas"
          icon={BookOpen}
        />
        <LibraryStat
          label="Materials"
          value={materials.length}
          detail="Private course files"
          icon={FileText}
        />
        <LibraryStat
          label="Ready to study"
          value={readyMaterials}
          detail="Materials parsed successfully"
          icon={BadgeCheck}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(230px,0.72fr)_minmax(0,1.8fr)]">
        <Card className="h-fit shadow-sm">
          <SectionHeading
            icon={LibraryBig}
            title="Subjects"
            description="Choose a subject to browse its topics."
            trailing={
              <Badge variant="secondary" className="shrink-0 font-mono">
                {subjects.length}
              </Badge>
            }
          />
          <CardContent>
            {subjects.length > 0 ? (
              <ul className="flex gap-2 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible">
                {subjects.map((subject) => {
                  const active = subject.id === selectedSubjectId;
                  const topicCount = topics.filter(
                    (topic) => topic.subjectId === subject.id,
                  ).length;
                  return (
                    <li key={subject.id} className="shrink-0 lg:shrink">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedSubjectId(subject.id);
                          setSelectedTopicId(
                            topics.find(
                              (topic) => topic.subjectId === subject.id,
                            )?.id ?? "",
                          );
                          setError(null);
                        }}
                        className={cn(
                          "flex min-h-10 min-w-36 w-full items-center justify-between gap-3 rounded-md px-3 py-2 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:min-w-0",
                          active
                            ? "bg-primary/10 font-medium text-primary"
                            : "text-foreground hover:bg-muted",
                        )}
                        aria-pressed={active}
                      >
                        <span className="truncate">{subject.name}</span>
                        <span
                          className={cn(
                            "font-mono text-xs tabular-nums",
                            active ? "text-primary" : "text-muted-foreground",
                          )}
                        >
                          {topicCount}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <EmptyState
                icon={LibraryBig}
                message="Subjects will appear here when the library is ready."
              />
            )}
          </CardContent>
        </Card>

        <Card className="shadow-sm">
          <SectionHeading
            icon={BookOpen}
            title={selectedSubject?.name ?? "Topics"}
            description="Select a topic to manage its source material."
            trailing={
              <Badge variant="secondary" className="shrink-0 font-mono">
                {subjectTopics.length} topics
              </Badge>
            }
          />
          <CardContent className="space-y-5">
            <form
              onSubmit={handleSubmit}
              className="grid gap-3 border-b pb-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end"
            >
              <div className="grid gap-2">
                <Label htmlFor="topic-name">Add a custom topic</Label>
                <Input
                  id="topic-name"
                  value={topicName}
                  onChange={(event) => setTopicName(event.target.value)}
                  placeholder="e.g. Cardiac cycle"
                  maxLength={80}
                  disabled={isPending || !selectedSubjectId}
                />
              </div>
              <Button type="submit" disabled={isPending || !selectedSubjectId}>
                <Plus />
                {isPending ? "Adding..." : "Add topic"}
              </Button>
            </form>

            {error && (
              <p className="text-sm text-destructive" role="alert">
                {error}
              </p>
            )}

            {subjectTopics.length === 0 ? (
              <EmptyState
                icon={FolderOpen}
                message="No topics in this subject yet. Add one above to start organizing study material."
              />
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-sm font-semibold">Topics</h2>
                  <span className="text-xs text-muted-foreground">
                    Select one to view its files
                  </span>
                </div>
                <ul className="grid gap-2 sm:grid-cols-2">
                  {subjectTopics.map((topic) => {
                    const active = topic.id === selectedTopic?.id;
                    const count = materialCounts.get(topic.id) ?? 0;
                    return (
                      <li key={topic.id}>
                        <button
                          type="button"
                          onClick={() => setSelectedTopicId(topic.id)}
                          aria-pressed={active}
                          className={cn(
                            "flex min-h-[76px] w-full items-center gap-3 rounded-lg border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                            active
                              ? "border-primary/40 bg-primary/5"
                              : "bg-card hover:bg-muted/60",
                          )}
                        >
                          <span
                            aria-hidden="true"
                            className={cn(
                              "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
                              active
                                ? "bg-primary/10 text-primary"
                                : "bg-muted text-muted-foreground",
                            )}
                          >
                            <BookOpen className="h-4 w-4" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium">
                              {topic.name}
                            </span>
                            <span className="mt-1 block text-xs text-muted-foreground">
                              {count} {count === 1 ? "file" : "files"}
                            </span>
                          </span>
                          {active && (
                            <Badge
                              variant="secondary"
                              className="shrink-0 text-primary"
                            >
                              Selected
                            </Badge>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {selectedTopic ? (
        <MaterialUploadZone
          topicId={selectedTopic.id}
          topicName={selectedTopic.name}
          materials={selectedTopicMaterials}
          outlines={outlines}
        />
      ) : (
        <Card className="shadow-sm">
          <CardContent className="pt-6">
            <EmptyState
              icon={FileText}
              message="Choose or add a topic before uploading study materials."
            />
          </CardContent>
        </Card>
      )}
    </section>
  );
}
