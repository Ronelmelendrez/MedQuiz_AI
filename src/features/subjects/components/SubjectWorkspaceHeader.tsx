"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { SubjectWorkspaceSummary } from "../queries/getSubjectWorkspace";
import { Badge } from "@/shared/ui/badge";
import { cn } from "@/shared/lib/utils";
import { SubjectManagementMenu } from "./SubjectManagementMenu";

const TABS = [
  { id: "overview", label: "Overview", path: "" },
  { id: "topics", label: "Topics", path: "/topics" },
  { id: "quizzes", label: "Quizzes", path: "/quizzes" },
  { id: "review", label: "Review", path: "/review" },
];

export function SubjectWorkspaceHeader({
  subject,
}: {
  subject: SubjectWorkspaceSummary;
}) {
  const pathname = usePathname();
  const basePath = `/subjects/${subject.slug}`;

  return (
    <header className="mb-7 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-3">
          <h1 className="min-w-0 break-words font-heading text-3xl tracking-tight sm:text-4xl">
            {subject.name}
          </h1>
          {!subject.isSystem && (
            <Badge variant="secondary">Custom subject</Badge>
          )}
        </div>
        <SubjectManagementMenu subject={subject} />
      </div>
      <nav aria-label="Subject sections" className="overflow-x-auto border-b">
        <ul className="flex min-w-max gap-1">
          {TABS.map((tab) => {
            const href = `${basePath}${tab.path}`;
            const active =
              tab.path === ""
                ? pathname === basePath
                : pathname === href || pathname.startsWith(`${href}/`);
            return (
              <li key={tab.id}>
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "inline-flex min-h-11 items-center gap-2 border-b-2 px-3 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    active
                      ? "border-primary text-foreground"
                      : "border-transparent text-muted-foreground hover:text-foreground",
                  )}
                >
                  {tab.label}
                  {tab.id === "review" && subject.needsReviewCount > 0 && (
                    <span className="rounded-full bg-muted px-2 py-0.5 font-mono text-xs tabular-nums">
                      {subject.needsReviewCount}
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </header>
  );
}
