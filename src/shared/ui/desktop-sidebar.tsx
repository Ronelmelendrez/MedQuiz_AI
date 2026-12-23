"use client";

import Link from "next/link";

import { SignOutButton } from "@/features/auth";
import { BrandLink, BrandMark } from "@/shared/ui/brand";
import { MainNav } from "@/shared/ui/main-nav";
import { SidebarSubjects } from "@/shared/ui/sidebar-subjects";
import { Button } from "@/shared/ui/button";
import { UserChip } from "@/shared/ui/user-chip";
import { cn } from "@/shared/lib/utils";
import { Plus } from "lucide-react";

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
        "sticky top-0 hidden h-screen shrink-0 flex-col border-r bg-card transition-[width] duration-200 lg:flex",
        collapsed ? "w-20" : "w-64",
      )}
    >
      <div
        className={cn(
          "flex h-16 items-center border-b",
          collapsed ? "justify-center px-1" : "px-5",
        )}
      >
        {collapsed ? (
          <Link
            href="/dashboard"
            aria-label="MedQuiz AI dashboard"
            className="rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <BrandMark />
          </Link>
        ) : (
          <BrandLink />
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
        <Button
          asChild
          className={cn(
            "mb-4 w-full justify-start bg-primary/10 text-primary hover:bg-primary/15",
            collapsed && "justify-center px-0",
          )}
          aria-label="Add material"
          title={collapsed ? "Add material" : undefined}
        >
          <Link href="/materials/new">
            <Plus />
            {!collapsed && "Add material"}
          </Link>
        </Button>
        {!collapsed && (
          <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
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

      <div className={cn("border-t", collapsed ? "p-2" : "p-3")}>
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
