"use client";

import { useState, useTransition } from "react";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";
import { MaterialUploadZone } from "@/features/materials";
import type { Material, MaterialOutline } from "@/features/materials";
import { createTopicAction } from "../actions/createTopic";
import type { Subject, Topic } from "../schemas/subject";

type LibraryViewProps = {
  subjects: Subject[];
  topics: Topic[];
  materials: Material[];
  outlines: MaterialOutline[];
};

export function LibraryView({
  subjects,
  topics,
  materials,
  outlines,
}: LibraryViewProps) {
  const [selectedSubjectId, setSelectedSubjectId] = useState(
    subjects[0]?.id ?? "",
  );
  const [selectedTopicId, setSelectedTopicId] = useState(
    topics.find((topic) => topic.subjectId === subjects[0]?.id)?.id ?? "",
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
    : [];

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
    });
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[240px_minmax(0,1fr)]">
      <aside className="border-b pb-4 lg:border-b-0 lg:border-r lg:pr-6">
        <p className="mb-3 text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
          Subjects
        </p>
        <div className="flex gap-2 overflow-x-auto lg:flex-col">
          {subjects.map((subject) => (
            <button
              key={subject.id}
              type="button"
              onClick={() => {
                setSelectedSubjectId(subject.id);
                setSelectedTopicId(
                  topics.find((topic) => topic.subjectId === subject.id)?.id ??
                    "",
                );
                setError(null);
              }}
              className={`min-w-fit rounded-md px-3 py-2 text-left text-sm transition-colors ${
                subject.id === selectedSubjectId
                  ? "bg-primary text-primary-foreground"
                  : "hover:bg-secondary"
              }`}
              aria-pressed={subject.id === selectedSubjectId}
            >
              {subject.name}
            </button>
          ))}
        </div>
      </aside>

      <section>
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <p className="font-mono text-xs uppercase text-muted-foreground">
              Subject
            </p>
            <h1 className="mt-1 font-heading text-3xl">
              {selectedSubject?.name ?? "Library"}
            </h1>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="mb-6 flex items-end gap-3 border-b pb-6"
        >
          <div className="grid flex-1 gap-2">
            <Label htmlFor="topic-name">Custom topic</Label>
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
            {isPending ? "Adding..." : "Add topic"}
          </Button>
        </form>

        {error && (
          <p className="mb-4 text-sm text-destructive" role="alert">
            {error}
          </p>
        )}

        {subjectTopics.length === 0 ? (
          <div className="rounded-[10px] border bg-card px-6 py-10">
            <p className="font-heading text-xl">No topics yet</p>
            <p className="mt-2 text-sm text-muted-foreground">
              Add your first topic to start organizing study material.
            </p>
          </div>
        ) : (
          <div className="overflow-hidden rounded-[10px] border">
            <div className="grid grid-cols-[1fr_auto] bg-secondary px-4 py-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              <span>Topic</span>
              <span>Status</span>
            </div>
            {subjectTopics.map((topic) => (
              <button
                key={topic.id}
                type="button"
                onClick={() => setSelectedTopicId(topic.id)}
                aria-pressed={topic.id === selectedTopic?.id}
                className="grid grid-cols-[1fr_auto] items-center border-t px-4 py-4"
              >
                <span className="font-medium">{topic.name}</span>
                <span
                  className={`rounded-full px-2 py-1 text-xs ${
                    topic.id === selectedTopic?.id
                      ? "bg-primary text-primary-foreground"
                      : "bg-secondary text-muted-foreground"
                  }`}
                >
                  {
                    materials.filter(
                      (material) => material.topicId === topic.id,
                    ).length
                  }{" "}
                  files
                </span>
              </button>
            ))}
          </div>
        )}

        {selectedTopic && (
          <MaterialUploadZone
            topicId={selectedTopic.id}
            topicName={selectedTopic.name}
            materials={selectedTopicMaterials}
            outlines={outlines}
          />
        )}
      </section>
    </div>
  );
}
