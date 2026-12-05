import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  FileText,
} from "lucide-react";
import type {
  Material,
  MaterialPage,
  MaterialStatus,
} from "../schemas/material";
import type { MaterialOutline } from "../schemas/outline";
import { formatMaterialSize } from "../services/material";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/ui/card";
import { OutlineEditor } from "./OutlineEditor";
import { MaterialReader } from "./MaterialReader";

type MaterialDetailViewProps = {
  material: Material;
  topic: {
    id: string;
    subjectId: string;
    name: string;
  };
  subjectName: string;
  pages: MaterialPage[];
  outline: MaterialOutline | null;
};

function statusClassName(status: MaterialStatus) {
  if (status === "ready") return "bg-correct/10 text-correct";
  if (status === "failed") return "bg-destructive/10 text-destructive";
  if (status === "parsing") return "bg-flag/10 text-flag";
  return "bg-muted text-muted-foreground";
}

function formatUploadDate(value: string) {
  return new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
  }).format(new Date(value));
}

export function MaterialDetailView({
  material,
  topic,
  subjectName,
  pages,
  outline,
}: MaterialDetailViewProps) {
  const selectedSections =
    outline?.items.filter((item) => item.selected).length ?? 0;
  const isApproved =
    material.status === "ready" && material.reviewStatus === "approved";
  const canGenerate =
    isApproved && outline?.status === "confirmed" && selectedSections > 0;
  const generateHref = `/generate?${new URLSearchParams({
    subjectId: topic.subjectId,
    topicId: topic.id,
    materialId: material.id,
  }).toString()}`;

  return (
    <section className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 space-y-2">
          <Button asChild variant="ghost" size="sm" className="-ml-3 w-fit">
            <Link href="/library">
              <ArrowLeft />
              Back to library
            </Link>
          </Button>
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-primary">
            Material detail
          </p>
          <h1 className="break-words font-heading text-3xl tracking-tight sm:text-4xl">
            {material.fileName}
          </h1>
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
            <span>{subjectName}</span>
            <span aria-hidden="true">/</span>
            <span>{topic.name}</span>
          </p>
        </div>
        <Badge
          variant="secondary"
          className={`w-fit shrink-0 capitalize ${statusClassName(material.status)}`}
        >
          {material.status}
        </Badge>
      </header>

      <MaterialReader
        materialId={material.id}
        materialReviewStatus={material.reviewStatus ?? "pending"}
        pages={pages}
      />

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.65fr)_minmax(280px,0.75fr)]">
        <OutlineEditor
          materialId={material.id}
          materialName={material.fileName}
          materialStatus={material.status}
          pageCount={material.pageCount}
          initialOutline={outline}
        />

        <aside className="space-y-4">
          <Card className="shadow-sm">
            <CardHeader className="flex-row items-start gap-3 space-y-0">
              <span
                aria-hidden="true"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-primary"
              >
                <FileText className="h-4 w-4" />
              </span>
              <div>
                <CardTitle className="text-base">Material details</CardTitle>
                <CardDescription className="mt-1">
                  File information and library location.
                </CardDescription>
              </div>
            </CardHeader>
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
                    {topic.name}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-4 py-3">
                  <dt className="text-sm text-muted-foreground">File size</dt>
                  <dd className="font-mono text-sm font-medium tabular-nums">
                    {formatMaterialSize(material.byteSize)}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-4 py-3">
                  <dt className="text-sm text-muted-foreground">Pages</dt>
                  <dd className="font-mono text-sm font-medium tabular-nums">
                    {material.pageCount ?? "Not detected"}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-4 py-3 last:pb-0">
                  <dt className="text-sm text-muted-foreground">Added</dt>
                  <dd className="text-right text-sm font-medium">
                    {formatUploadDate(material.createdAt)}
                  </dd>
                </div>
              </dl>
            </CardContent>
          </Card>

          <Card className="border-primary/20 shadow-sm">
            <CardHeader className="flex-row items-start gap-3 space-y-0">
              <span
                aria-hidden="true"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
              >
                {canGenerate ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : (
                  <BookOpen className="h-4 w-4" />
                )}
              </span>
              <div>
                <CardTitle className="text-base">Next step</CardTitle>
                <CardDescription className="mt-1">
                  {canGenerate
                    ? `${selectedSections} confirmed sections are ready to study.`
                    : !isApproved
                      ? "Review and approve every extracted page before generating a quiz."
                      : "Confirm at least one source section before generating a quiz."}
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              {canGenerate ? (
                <Button asChild className="w-full">
                  <Link href={generateHref}>
                    Configure a quiz
                    <ArrowRight />
                  </Link>
                </Button>
              ) : (
                <p className="rounded-md bg-muted/60 p-3 text-xs leading-relaxed text-muted-foreground">
                  {isApproved
                    ? "Only confirmed sections from this material will be offered as quiz sources."
                    : "Quiz generation stays unavailable until this material is fully reviewed and approved."}
                </p>
              )}
            </CardContent>
          </Card>
        </aside>
      </div>
    </section>
  );
}
