"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, ChevronDown } from "lucide-react";
import { cn } from "@/shared/lib/utils";

type SidebarSubject = {
  slug: string;
  name: string;
  topicCount: number;
};

export function SidebarSubjects({
  subjects,
  collapsed = false,
}: {
  subjects: SidebarSubject[];
  collapsed?: boolean;
}) {
  const pathname = usePathname();

  if (collapsed) {
    return (
      <Link
        href="/subjects"
        aria-label="All subjects"
        title="Subjects"
        aria-current={pathname.startsWith("/subjects") ? "page" : undefined}
        className={cn(
          "mx-auto mt-3 flex h-12 w-12 items-center justify-center rounded-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--highlight)]",
          pathname.startsWith("/subjects")
            ? "bg-[var(--cta)] text-[var(--cta-foreground)]"
            : "text-[var(--paper)]/75 hover:bg-white/10 hover:text-[var(--paper)]",
        )}
      >
        <BookOpen className="h-4 w-4" aria-hidden />
      </Link>
    );
  }

  return (
    <details open className="mt-4">
      <summary className="flex min-h-10 cursor-pointer list-none items-center gap-2 rounded-none px-3 py-2 text-sm font-medium text-[var(--paper)]/75 hover:bg-white/10 hover:text-[var(--paper)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--highlight)] [&::-webkit-details-marker]:hidden">
        <BookOpen className="h-4 w-4 shrink-0" aria-hidden />
        <span className="min-w-0 flex-1">Subjects</span>
        <span
          className="border border-[var(--rule-on-desk)] px-1.5 py-0.5 text-xs font-semibold tabular-nums"
          style={{ fontFamily: "var(--font-rubric), sans-serif" }}
        >
          {subjects.length}
        </span>
        <ChevronDown className="h-3.5 w-3.5" aria-hidden />
      </summary>
      <ul className="mt-1 space-y-1 pl-3">
        <li>
          <Link
            href="/subjects"
            aria-current={pathname === "/subjects" ? "page" : undefined}
            className={cn(
              "block truncate rounded-none px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--highlight)]",
              pathname === "/subjects"
                ? "bg-[var(--cta)] font-semibold text-[var(--cta-foreground)]"
                : "text-[var(--paper)]/75 hover:bg-white/10 hover:text-[var(--paper)]",
            )}
          >
            All subjects
          </Link>
        </li>
        {subjects.map((subject) => {
          const href = `/subjects/${subject.slug}`;
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <li key={subject.slug}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                title={`${subject.name} · ${subject.topicCount} ${
                  subject.topicCount === 1 ? "topic" : "topics"
                }`}
                className={cn(
                  "flex min-h-9 items-center gap-2 rounded-none px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--highlight)]",
                  active
                    ? "bg-[var(--cta)] font-semibold text-[var(--cta-foreground)]"
                    : "text-[var(--paper)]/75 hover:bg-white/10 hover:text-[var(--paper)]",
                )}
              >
                <span className="min-w-0 flex-1 truncate">{subject.name}</span>
                <span className="shrink-0 text-xs tabular-nums">
                  {subject.topicCount}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </details>
  );
}
