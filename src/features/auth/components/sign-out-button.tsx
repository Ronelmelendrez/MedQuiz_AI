"use client";

import { LogOut } from "lucide-react";

import { Button } from "@/shared/ui/button";
import { cn } from "@/shared/lib/utils";
import { signOutAction } from "../actions/signOut";

export function SignOutButton({
  className,
  collapsed = false,
}: {
  className?: string;
  collapsed?: boolean;
}) {
  return (
    <form action={signOutAction} className={className}>
      <Button
        type="submit"
        variant="ghost"
        aria-label={collapsed ? "Sign out" : undefined}
        title={collapsed ? "Sign out" : undefined}
        className={cn(
          "w-full gap-2 rounded-none text-[var(--paper)]/75 hover:bg-white/10 hover:text-[var(--paper)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--highlight)]",
          collapsed ? "justify-center px-0" : "justify-start px-3",
        )}
      >
        <LogOut />
        {!collapsed && "Sign out"}
      </Button>
    </form>
  );
}
