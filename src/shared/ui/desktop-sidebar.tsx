"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { SignOutButton } from "@/features/auth";
import { BrandLink, BrandMark } from "@/shared/ui/brand";
import { Button } from "@/shared/ui/button";
import { MainNav } from "@/shared/ui/main-nav";
import { UserChip } from "@/shared/ui/user-chip";
import { cn } from "@/shared/lib/utils";

export function DesktopSidebar({
  email,
  isAdmin,
}: {
  email: string | null;
  isAdmin: boolean;
}) {
  const [collapsed, setCollapsed] = useState(false);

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

      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        aria-expanded={!collapsed}
        aria-controls="desktop-sidebar-navigation"
        title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        className="absolute right-0 top-1/2 z-10 translate-x-1/2 -translate-y-1/2 rounded-full border bg-card shadow-sm"
        onClick={() => setCollapsed((value) => !value)}
      >
        {collapsed ? <ChevronRight /> : <ChevronLeft />}
      </Button>

      <nav
        id="desktop-sidebar-navigation"
        className={cn("flex-1 overflow-y-auto py-4", collapsed ? "px-2" : "px-3")}
        aria-label="Sidebar"
      >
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
      </nav>

      <div className={cn("border-t", collapsed ? "p-2" : "p-3")}>
        <UserChip
          email={email}
          compact={collapsed}
          className={cn("pb-2", collapsed ? "justify-center px-0" : "px-3")}
        />
        <SignOutButton collapsed={collapsed} />
      </div>
    </aside>
  );
}
