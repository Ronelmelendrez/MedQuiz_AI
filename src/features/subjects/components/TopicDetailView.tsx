import Link from "next/link";
import { ArrowRight, FileText, Sparkles } from "lucide-react";
import type { Material } from "@/features/materials";
import { MaterialUploadZone } from "@/features/materials";
import type { MaterialOutline } from "@/features/materials";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { Card, CardContent } from "@/shared/ui/card";
import { PageHeader } from "@/shared/ui/page-header";
import type { SubjectOverview, TopicOverview } from "../schemas/subject";

function materialStatus(material: Material) {
  if (material.status === "ready" && material.reviewStatus !== "approved") {
    return "Review required";
  }
  return material.status;
}

function statusStyle(material: Material) {
  if (material.status === "ready" && material.reviewStatus === "approved") {
    return "bg-correct/10 text-correct";
  }
  if (material.status === "failed") return "bg-destructive/10 text-destructive";
  if (material.status === "parsing" || material.status === "uploaded") {
    return "bg-flag/10 text-flag";
  }
  return "bg-muted text-muted-foreground";
}

export function TopicDetailView({
  subject,
  topic,
  materials,
  outlines,
  showHeading = true,
}: {
  subject: SubjectOverview;
  topic: TopicOverview;
  materials: Material[];
  outlines: MaterialOutline[];
  showHeading?: boolean;
}) {
  const generateHref = `/generate?${new URLSearchParams({
    subjectId: subject.id,
    topicId: topic.id,
  }).toString()}`;
  const addMaterialHref = `/materials/new?${new URLSearchParams({
    subject: subject.slug,
    topic: topic.id,
  }).toString()}`;

  return (
    <section className="space-y-6">
      {showHeading ? (
        <PageHeader
          title={topic.name}
          actions={
            <div className="flex flex-wrap gap-2">
              <Button asChild variant="outline">
                <Link href={addMaterialHref}>Add material</Link>
              </Button>
              <Button asChild>
                <Link href={generateHref}>
                  <Sparkles />
                  Generate quiz
                </Link>
              </Button>
            </div>
          }
        />
      ) : (
        <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-heading text-2xl tracking-tight">
              {topic.name}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {topic.materialCount} materials · {topic.readyCount} ready
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline">
              <Link href={addMaterialHref}>Add material</Link>
            </Button>
            <Button asChild>
              <Link href={generateHref}>
                <Sparkles />
                Generate quiz
              </Link>
            </Button>
          </div>
        </header>
      )}

      {showHeading && (
        <p className="text-sm text-muted-foreground">
          {topic.materialCount} materials · {topic.readyCount} ready
        </p>
      )}

      {materials.length > 0 ? (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[36rem] text-left text-sm">
              <thead className="border-b bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th scope="col" className="px-5 py-3 font-medium">
                    Material
                  </th>
                  <th scope="col" className="px-5 py-3 font-medium">
                    Status
                  </th>
                  <th scope="col" className="px-5 py-3 font-medium">
                    Added
                  </th>
                  <th scope="col" className="px-5 py-3">
                    <span className="sr-only">Open material</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {materials.map((material) => (
                  <tr key={material.id}>
                    <th scope="row" className="px-5 py-4 font-medium">
                      <Link
                        href={`/library/${material.id}`}
                        className="inline-flex items-center gap-2 rounded-sm hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <FileText className="h-4 w-4 text-muted-foreground" />
                        <span className="truncate">{material.fileName}</span>
                      </Link>
                    </th>
                    <td className="px-5 py-4">
                      <Badge
                        variant="secondary"
                        className={`capitalize ${statusStyle(material)}`}
                      >
                        {materialStatus(material)}
                      </Badge>
                    </td>
                    <td className="px-5 py-4 text-muted-foreground">
                      {new Intl.DateTimeFormat("en", {
                        dateStyle: "medium",
                      }).format(new Date(material.createdAt))}
                    </td>
                    <td className="px-5 py-4 text-right">
                      <Link
                        href={`/library/${material.id}`}
                        aria-label={`Open ${material.fileName}`}
                        className="inline-flex rounded p-1 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <ArrowRight className="h-4 w-4" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        <Card>
          <CardContent className="py-10 text-center">
            <p className="font-medium">No materials in this topic yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Add a file, then review and approve it before generating a quiz.
            </p>
            <Button asChild size="sm" className="mt-4">
              <Link href={addMaterialHref}>Add material</Link>
            </Button>
          </CardContent>
        </Card>
      )}

      <MaterialUploadZone
        topicId={topic.id}
        topicName={topic.name}
        materials={materials}
        outlines={outlines}
        subjectId={subject.id}
        subjectSlug={subject.slug}
        topics={[{ id: topic.id, name: topic.name }]}
        linkOnly
      />
    </section>
  );
}
