"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { SubjectWorkspaceSummary } from "../queries/getSubjectWorkspace";
import { cn } from "@/shared/lib/utils";
import shellStyles from "@/shared/ui/app-shell.module.css";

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
      <div className="flex flex-wrap items-center gap-3">
        <h1
          className="min-w-0 text-4xl font-semibold break-words tracking-[0.01em] text-[var(--ink)] uppercase"
          style={{ fontFamily: "var(--font-rubric), sans-serif" }}
        >
          {subject.name}
        </h1>
        {!subject.isSystem && (
          <span className={shellStyles.tag}>Custom subject</span>
        )}
      </div>
      <nav
        aria-label="Subject sections"
        className="overflow-x-auto border-b-2 border-[var(--ink)]"
      >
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
                    "-mb-0.5 inline-flex min-h-11 items-center gap-2 border-b-[3px] px-3 font-[family-name:var(--font-rubric)] text-base font-semibold tracking-[0.06em] uppercase focus-visible:outline-2 focus-visible:outline-[var(--signal)]",
                    active
                      ? "border-[var(--signal)] text-[var(--ink)]"
                      : "border-transparent text-[var(--ink-soft)] hover:text-[var(--ink)]",
                  )}
                >
                  {tab.label}
                  {tab.id === "review" && subject.needsReviewCount > 0 && (
                    <span
                      className="border border-[var(--ink)] px-1.5 py-0.5 text-xs font-semibold tabular-nums"
                      style={{ fontFamily: "var(--font-rubric), sans-serif" }}
                    >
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
