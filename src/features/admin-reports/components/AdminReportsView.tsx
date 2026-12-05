"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  ClipboardList,
  Clock3,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import type { AdminReport, ReportStatus } from "../schemas/adminReport";
import { updateReportStatusAction } from "../actions/updateReportStatus";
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
import { cn } from "@/shared/lib/utils";

type ReportFilter = "all" | ReportStatus;

const STATUS_LABELS: Record<ReportStatus, string> = {
  open: "Open",
  reviewing: "In review",
  resolved: "Resolved",
  dismissed: "Dismissed",
};

const REASON_LABELS: Record<AdminReport["reason"], string> = {
  "wrong-answer": "Wrong answer",
  "off-source": "Not supported by source",
  unclear: "Unclear wording",
  other: "Other",
};

const VALIDATION_LABELS: Record<
  AdminReport["question"]["validationStatus"],
  string
> = {
  unvalidated: "Unvalidated",
  "auto-validated": "Validated",
  reported: "Reported",
  rejected: "Rejected",
};

function formatReportDate(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(new Date(value));
}

function StatusSummary({
  status,
  count,
  icon: Icon,
}: {
  status: ReportStatus;
  count: number;
  icon: typeof Clock3;
}) {
  return (
    <Card className="shadow-sm">
      <CardContent className="flex items-center justify-between gap-3 p-4">
        <div>
          <p className="text-sm text-muted-foreground">
            {STATUS_LABELS[status]}
          </p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">
            {count}
          </p>
        </div>
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted text-primary">
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
      </CardContent>
    </Card>
  );
}

export function AdminReportsView({ reports }: { reports: AdminReport[] }) {
  const router = useRouter();
  const [filter, setFilter] = useState<ReportFilter>("all");
  const [feedback, setFeedback] = useState<Record<string, string>>({});
  const [savingReportId, setSavingReportId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const counts = {
    open: reports.filter((report) => report.status === "open").length,
    reviewing: reports.filter((report) => report.status === "reviewing").length,
    resolved: reports.filter((report) => report.status === "resolved").length,
    dismissed: reports.filter((report) => report.status === "dismissed").length,
  };
  const filteredReports =
    filter === "all"
      ? reports
      : reports.filter((report) => report.status === filter);

  function handleSubmit(
    event: React.SubmitEvent<HTMLFormElement>,
    reportId: string,
  ) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setFeedback((current) => ({ ...current, [reportId]: "" }));
    setSavingReportId(reportId);

    startTransition(async () => {
      const result = await updateReportStatusAction({
        reportId,
        status: formData.get("status"),
      });

      setFeedback((current) => ({
        ...current,
        [reportId]: result.ok ? "Status saved." : result.error.message,
      }));
      setSavingReportId(null);
      if (result.ok) router.refresh();
    });
  }

  return (
    <section className="space-y-6">
      <header className="space-y-2">
        <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-primary">
          Administration
        </p>
        <h1 className="font-heading text-3xl tracking-tight sm:text-4xl">
          Reported questions
        </h1>
        <p className="max-w-2xl text-muted-foreground">
          Review student feedback and decide whether a reported question should
          stay in the study pool.
        </p>
      </header>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatusSummary status="open" count={counts.open} icon={ClipboardList} />
        <StatusSummary
          status="reviewing"
          count={counts.reviewing}
          icon={Clock3}
        />
        <StatusSummary
          status="resolved"
          count={counts.resolved}
          icon={CheckCircle2}
        />
        <StatusSummary
          status="dismissed"
          count={counts.dismissed}
          icon={XCircle}
        />
      </div>

      <div
        className="flex flex-wrap gap-2"
        role="tablist"
        aria-label="Filter question reports"
      >
        {(
          [["all", "All reports"], ...Object.entries(STATUS_LABELS)] as Array<
            [ReportFilter, string]
          >
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={filter === value}
            onClick={() => setFilter(value)}
            className={cn(
              "rounded-md border px-3 py-1.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              filter === value
                ? "border-primary/40 bg-primary/10 font-medium text-primary"
                : "text-muted-foreground hover:bg-muted",
            )}
          >
            {label}
            {value !== "all" && (
              <span className="ml-2 font-mono text-xs tabular-nums">
                {counts[value]}
              </span>
            )}
          </button>
        ))}
      </div>

      {filteredReports.length > 0 ? (
        <div className="space-y-4">
          {filteredReports.map((report) => (
            <Card key={report.id} className="shadow-sm">
              <CardHeader className="flex-row items-start justify-between gap-4 space-y-0">
                <div className="min-w-0 space-y-1">
                  <CardTitle className="text-base">
                    Report {report.id.slice(0, 8)}
                  </CardTitle>
                  <CardDescription>
                    Submitted {formatReportDate(report.createdAt)} UTC
                  </CardDescription>
                </div>
                <Badge
                  variant={
                    report.status === "open" ? "destructive" : "secondary"
                  }
                  className="shrink-0"
                >
                  {STATUS_LABELS[report.status]}
                </Badge>
              </CardHeader>
              <CardContent className="grid gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(260px,0.8fr)]">
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="outline">
                      {REASON_LABELS[report.reason]}
                    </Badge>
                    <Badge variant="secondary">
                      {VALIDATION_LABELS[report.question.validationStatus]}
                    </Badge>
                  </div>

                  {report.details && (
                    <div className="rounded-md border-l-2 border-primary bg-muted/40 px-4 py-3">
                      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        Student details
                      </p>
                      <p className="mt-1 whitespace-pre-wrap text-sm leading-6">
                        {report.details}
                      </p>
                    </div>
                  )}

                  <article className="rounded-lg border bg-background p-4">
                    {report.question.sourceDeleted ? (
                      <p className="text-sm text-muted-foreground">
                        Source content was deleted. The report remains visible,
                        but the question text was redacted.
                      </p>
                    ) : (
                      <>
                        <p className="font-heading text-base leading-7">
                          {report.question.stem}
                        </p>
                        <ul className="mt-3 space-y-2">
                          {report.question.choices.map((choice) => (
                            <li
                              key={choice.id}
                              className={cn(
                                "rounded-md border px-3 py-2 text-sm leading-6",
                                report.question.correct.includes(choice.id)
                                  ? "border-[hsl(var(--correct))] bg-[hsl(var(--correct)/0.08)]"
                                  : "bg-card",
                              )}
                            >
                              <span className="mr-2 font-mono text-xs">
                                {choice.id}
                              </span>
                              {choice.text}
                              {report.question.correct.includes(choice.id) && (
                                <span className="ml-2 text-xs font-medium text-[hsl(var(--correct))]">
                                  Current answer
                                </span>
                              )}
                            </li>
                          ))}
                        </ul>
                        <details className="mt-3 border-t pt-3">
                          <summary className="cursor-pointer text-sm font-medium">
                            View explanation
                          </summary>
                          <p className="mt-2 text-sm leading-6 text-muted-foreground">
                            {report.question.explanation}
                          </p>
                        </details>
                      </>
                    )}
                  </article>
                </div>

                <form
                  key={`${report.id}:${report.status}`}
                  onSubmit={(event) => handleSubmit(event, report.id)}
                  className="space-y-3 rounded-lg border bg-muted/20 p-4"
                >
                  <div className="space-y-2">
                    <Label htmlFor={`status-${report.id}`}>Review status</Label>
                    <select
                      id={`status-${report.id}`}
                      name="status"
                      defaultValue={report.status}
                      disabled={isPending}
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                    >
                      {Object.entries(STATUS_LABELS).map(([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    Resolving rejects this question from future quizzes.
                    Dismissing restores it only if no other report remains
                    active or resolved.
                  </p>
                  <Button
                    type="submit"
                    variant="outline"
                    disabled={isPending}
                    className="w-full"
                  >
                    {isPending && savingReportId === report.id
                      ? "Saving..."
                      : "Save review"}
                  </Button>
                  {feedback[report.id] && (
                    <p
                      className={cn(
                        "text-sm",
                        feedback[report.id] === "Status saved."
                          ? "text-muted-foreground"
                          : "text-destructive",
                      )}
                      role={
                        feedback[report.id] === "Status saved."
                          ? "status"
                          : "alert"
                      }
                    >
                      {feedback[report.id]}
                    </p>
                  )}
                  <p className="font-mono text-[11px] text-muted-foreground">
                    Updated {formatReportDate(report.updatedAt)} UTC
                  </p>
                </form>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card className="shadow-sm">
          <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-muted text-primary">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-sm font-semibold">
                {reports.length === 0
                  ? "No question reports yet"
                  : "No reports in this status"}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {reports.length === 0
                  ? "Student-submitted question reports will appear here for review."
                  : "Choose another status filter to see more reports."}
              </p>
            </div>
          </CardContent>
        </Card>
      )}
    </section>
  );
}
