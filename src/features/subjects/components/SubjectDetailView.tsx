"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ArrowRight, BookOpen, Plus, Sparkles } from "lucide-react";
import { createTopicAction } from "../actions/createTopic";
import { deleteTopicAction } from "../actions/deleteTopic";
import { renameTopicAction } from "../actions/renameTopic";
import type { SubjectOverview, TopicOverview } from "../schemas/subject";
import { MaterialUploadZone } from "@/features/materials";
import type { Material, MaterialOutline } from "@/features/materials";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { Card, CardContent } from "@/shared/ui/card";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";
import { PageHeader } from "@/shared/ui/page-header";
import { notify } from "@/shared/ui/toast";

function formatActivity(value: string | null) {
  if (!value) return "No materials yet";
  return new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(
    new Date(value),
  );
}

function TopicActions({
  topic,
  topics,
}: {
  topic: TopicOverview;
  topics: TopicOverview[];
}) {
  const router = useRouter();
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState(topic.name);
  const [error, setError] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [destinationTopicId, setDestinationTopicId] = useState("");
  const [pending, setPending] = useState(false);
  const destinations = topics.filter((item) => item.id !== topic.id);

  async function rename(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setPending(true);
    let result: Awaited<ReturnType<typeof renameTopicAction>>;
    try {
      result = await renameTopicAction({ topicId: topic.id, name });
    } catch {
      setPending(false);
      setError("Could not rename the topic. Please try again.");
      return;
    }
    setPending(false);

    if (!result.ok) {
      setError(result.error.message);
      return;
    }

    setRenaming(false);
    notify.success("Topic renamed.");
    router.refresh();
  }

  async function remove() {
    setPending(true);
    setError(null);
    let result: Awaited<ReturnType<typeof deleteTopicAction>>;
    try {
      result = await deleteTopicAction({
        topicId: topic.id,
        destinationTopicId: destinationTopicId || undefined,
      });
    } catch {
      setPending(false);
      setError("Could not delete the topic. Please try again.");
      return;
    }
    setPending(false);

    if (!result.ok) {
      setError(result.error.message);
      return;
    }

    setDeleteOpen(false);
    notify.success(
      result.value.movedMaterials > 0
        ? `Topic deleted. ${result.value.movedMaterials} ${
            result.value.movedMaterials === 1 ? "file was" : "files were"
          } moved.`
        : "Topic deleted. Your files and questions were not changed.",
    );
    router.refresh();
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {renaming ? (
        <form onSubmit={rename} className="flex items-center gap-2">
          <Label className="sr-only" htmlFor={`rename-${topic.id}`}>
            New topic name
          </Label>
          <Input
            id={`rename-${topic.id}`}
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={80}
            autoFocus
            className="h-8 w-40"
          />
          <Button size="sm" type="submit" disabled={pending}>
            Save
          </Button>
          <Button
            size="sm"
            type="button"
            variant="ghost"
            disabled={pending}
            onClick={() => {
              setName(topic.name);
              setError(null);
              setRenaming(false);
            }}
          >
            Cancel
          </Button>
        </form>
      ) : (
        <>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => setRenaming(true)}
          >
            Rename
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => {
              setDestinationTopicId("");
              setDeleteOpen(true);
            }}
          >
            Delete
          </Button>
        </>
      )}
      {error && (
        <p role="alert" className="w-full text-xs text-destructive">
          {error}
        </p>
      )}
      {deleteOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby={`delete-topic-title-${topic.id}`}
            aria-describedby={`delete-topic-description-${topic.id}`}
            className="w-full max-w-md rounded-xl border bg-background p-6 shadow-xl"
          >
            <h2
              id={`delete-topic-title-${topic.id}`}
              className="text-lg font-semibold"
            >
              Delete “{topic.name}”?
            </h2>
            <p
              id={`delete-topic-description-${topic.id}`}
              className="mt-2 text-sm text-muted-foreground"
            >
              {topic.materialCount === 0
                ? "This removes the topic only. Your files and questions stay."
                : `This topic has ${topic.materialCount} ${
                    topic.materialCount === 1 ? "file" : "files"
                  }. Choose another topic in this subject to move them to. Files, questions, and exam history will be kept.`}
            </p>
            {topic.materialCount > 0 && (
              <div className="mt-4 grid gap-2">
                <Label htmlFor={`destination-${topic.id}`}>Move files to</Label>
                {destinations.length > 0 ? (
                  <select
                    id={`destination-${topic.id}`}
                    value={destinationTopicId}
                    onChange={(event) =>
                      setDestinationTopicId(event.target.value)
                    }
                    className="h-9 rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <option value="" disabled>
                      Choose a topic
                    </option>
                    {destinations.map((destination) => (
                      <option key={destination.id} value={destination.id}>
                        {destination.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Add another topic in this subject before deleting this one.
                  </p>
                )}
              </div>
            )}
            {error && (
              <p role="alert" className="mt-3 text-sm text-destructive">
                {error}
              </p>
            )}
            <div className="mt-6 flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={pending}
                onClick={() => {
                  setDeleteOpen(false);
                  setError(null);
                }}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={
                  pending ||
                  (topic.materialCount > 0 &&
                    (!destinationTopicId || destinations.length === 0))
                }
                onClick={() => void remove()}
              >
                {pending ? "Deleting..." : "Delete topic"}
              </Button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

export function SubjectDetailView({
  subject,
  topics,
  materials,
  outlines,
  pasteTextEnabled = false,
  showHeading = true,
}: {
  subject: SubjectOverview;
  topics: TopicOverview[];
  materials: Material[];
  outlines: MaterialOutline[];
  pasteTextEnabled?: boolean;
  showHeading?: boolean;
}) {
  const router = useRouter();
  const [topicName, setTopicName] = useState("");
  const [topicError, setTopicError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function addTopic(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTopicError(null);
    setPending(true);
    let result: Awaited<ReturnType<typeof createTopicAction>>;
    try {
      result = await createTopicAction({
        subjectId: subject.id,
        name: topicName,
      });
    } catch {
      setPending(false);
      setTopicError("Could not add the topic. Please try again.");
      return;
    }
    setPending(false);

    if (!result.ok) {
      setTopicError(result.error.message);
      return;
    }

    setTopicName("");
    notify.success("Topic added.");
    router.refresh();
  }

  const topicLinks = topics.map(({ id, name }) => ({ id, name }));

  return (
    <section className="space-y-6">
      {showHeading && (
        <>
          <PageHeader
            title={subject.name}
            actions={
              <Button
                type="button"
                onClick={() =>
                  document
                    .getElementById("subject-upload")
                    ?.scrollIntoView({ behavior: "smooth", block: "start" })
                }
              >
                <Plus />
                Upload material
              </Button>
            }
          />

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
            <span>{subject.topicCount} topics</span>
            <span>{subject.materialCount} materials</span>
            <span>{subject.readyCount} ready</span>
            {!subject.isSystem && (
              <Badge variant="secondary">Custom subject</Badge>
            )}
          </div>
        </>
      )}

      <Card>
        <CardContent className="p-5">
          <form
            onSubmit={addTopic}
            className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end"
          >
            <div className="grid gap-2">
              <Label htmlFor="new-topic-name">Add a topic</Label>
              <Input
                id="new-topic-name"
                value={topicName}
                onChange={(event) => setTopicName(event.target.value)}
                maxLength={80}
                placeholder="e.g. Cardiac cycle"
                disabled={pending}
              />
              {topicError && (
                <p role="alert" className="text-sm text-destructive">
                  {topicError}
                </p>
              )}
            </div>
            <Button type="submit" disabled={pending}>
              <Plus />
              {pending ? "Adding..." : "Add topic"}
            </Button>
          </form>
        </CardContent>
      </Card>

      {topics.length > 0 ? (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[48rem] text-left text-sm">
              <thead className="border-b bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th scope="col" className="px-5 py-3 font-medium">
                    Topic
                  </th>
                  <th scope="col" className="px-5 py-3 font-medium">
                    Materials
                  </th>
                  <th scope="col" className="px-5 py-3 font-medium">
                    Status
                  </th>
                  <th scope="col" className="px-5 py-3 font-medium">
                    Last quiz
                  </th>
                  <th scope="col" className="px-5 py-3">
                    <span className="sr-only">Topic actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {topics.map((topic) => {
                  const generateHref = `/generate?${new URLSearchParams({
                    subjectId: subject.id,
                    topicId: topic.id,
                  }).toString()}`;
                  return (
                    <tr key={topic.id}>
                      <th scope="row" className="px-5 py-4 font-medium">
                        <Link
                          href={`/subjects/${subject.slug}/topics/${topic.id}`}
                          className="inline-flex items-center gap-2 rounded-sm hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <BookOpen
                            className="h-4 w-4 shrink-0 text-muted-foreground"
                            aria-hidden
                          />
                          <span className="truncate">{topic.name}</span>
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                        </Link>
                      </th>
                      <td className="px-5 py-4 tabular-nums">
                        {topic.materialCount}
                      </td>
                      <td className="px-5 py-4">
                        <span className="inline-flex flex-wrap gap-2 text-xs">
                          <Badge variant="secondary">
                            {topic.readyCount} ready
                          </Badge>
                          {topic.processingCount > 0 && (
                            <Badge variant="outline">
                              {topic.processingCount} processing
                            </Badge>
                          )}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-muted-foreground">
                        {topic.lastQuizAt
                          ? formatActivity(topic.lastQuizAt)
                          : "None yet"}
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center justify-end gap-2">
                          <Button asChild size="sm" variant="outline">
                            <Link href={generateHref}>
                              <Sparkles />
                              Quiz
                            </Link>
                          </Button>
                          <TopicActions topic={topic} topics={topics} />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        <Card>
          <CardContent className="py-10 text-center">
            <p className="font-medium">No topics in {subject.name} yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Add a topic above, then upload a study material.
            </p>
          </CardContent>
        </Card>
      )}

      <div id="subject-upload" className="scroll-mt-24">
        <MaterialUploadZone
          topicId={topics[0]?.id ?? ""}
          topicName={subject.name}
          subjectId={subject.id}
          topics={topicLinks}
          createTopic={createTopicAction}
          materials={materials}
          outlines={outlines}
          pasteTextEnabled={pasteTextEnabled}
        />
      </div>
    </section>
  );
}
