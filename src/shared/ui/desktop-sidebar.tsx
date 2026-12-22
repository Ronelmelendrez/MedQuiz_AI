"use client";

import Link from "next/link";

import { SignOutButton } from "@/features/auth";
import { BrandMark } from "@/shared/ui/brand";
import { MainNav } from "@/shared/ui/main-nav";
import { SidebarSubjects } from "@/shared/ui/sidebar-subjects";
import { UserChip } from "@/shared/ui/user-chip";
import { cn } from "@/shared/lib/utils";
import shellStyles from "@/shared/ui/app-shell.module.css";

export function DesktopSidebar({
  email,
  name,
  avatarUrl,
  isAdmin,
  collapsed = false,
  subjects,
}: {
  email: string | null;
  name?: string | null;
  avatarUrl?: string | null;
  isAdmin: boolean;
  collapsed?: boolean;
  subjects: Array<{ slug: string; name: string; topicCount: number }>;
}) {
  return (
    <aside
      aria-label="Primary sidebar"
      className={cn(
        shellStyles.desk,
        "sticky top-0 hidden h-screen shrink-0 flex-col border-r border-[var(--rule-on-desk)] transition-[width] duration-200 lg:flex",
        collapsed ? "w-20" : "w-64",
      )}
    >
      <div
        className={cn(
          "flex h-16 items-center border-b border-[var(--rule-on-desk)]",
          collapsed ? "justify-center px-1" : "px-5",
        )}
      >
        {collapsed ? (
          <Link
            href="/dashboard"
            aria-label="MedQuiz AI dashboard"
            className="rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--highlight)]"
          >
            <BrandMark />
          </Link>
        ) : (
          <Link
            href="/dashboard"
            aria-label="MedQuiz AI home"
            className="flex items-center gap-2.5 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--highlight)]"
          >
            <BrandMark />
            <span
              className="text-lg font-semibold tracking-tight text-[var(--paper)]"
              style={{ fontFamily: "var(--font-rubric), sans-serif" }}
            >
              MedQuiz <span style={{ color: "var(--highlight)" }}>AI</span>
            </span>
          </Link>
        )}
      </div>

      <nav
        id="desktop-sidebar-navigation"
        className={cn(
          "flex-1 overflow-y-auto py-4",
          collapsed ? "px-2" : "px-3",
        )}
        aria-label="Sidebar"
      >
        {!collapsed && (
          <p
            className={`${shellStyles.rubricLabel} px-3 pb-2`}
            style={{ color: "var(--highlight)" }}
          >
            Study
          </p>
        )}
        <MainNav
          className={cn(
            "flex-col items-stretch gap-1",
            collapsed && "items-center",
          )}
          isAdmin={isAdmin}
          collapsed={collapsed}
        />
        <SidebarSubjects subjects={subjects} collapsed={collapsed} />
      </nav>

      <div
        className={cn(
          "border-t border-[var(--rule-on-desk)]",
          collapsed ? "p-2" : "p-3",
        )}
      >
        <UserChip
          email={email}
          name={name}
          avatarUrl={avatarUrl}
          compact={collapsed}
          className={cn("pb-2", collapsed ? "justify-center px-0" : "px-3")}
        />
        <SignOutButton collapsed={collapsed} />
      </div>
    </aside>
  );
}
