"use client";

import Link from "next/link";
import Image from "next/image";
import { ShieldCheck, Settings } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/ui/dropdown-menu";

export function UserChip({
  email,
  name,
  avatarUrl,
  className,
  compact = false,
}: {
  email?: string | null;
  name?: string | null;
  avatarUrl?: string | null;
  className?: string;
  compact?: boolean;
}) {
  const initial =
    name?.trim().charAt(0).toUpperCase() ??
    email?.trim().charAt(0).toUpperCase() ??
    "U";
  const safeAvatarUrl =
    avatarUrl && /^https?:\/\//i.test(avatarUrl) ? avatarUrl : null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className={cn(
            "flex min-w-0 items-center gap-2.5 rounded-lg px-3 py-1.5 text-left transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            compact && "justify-center px-0",
            className,
          )}
          aria-label={
            email ? `Account menu for ${email}` : "Open account menu"
          }
        >
          {safeAvatarUrl ? (
            <Image
              src={safeAvatarUrl}
              alt={`${name?.trim() || email || "User"} profile avatar`}
              width={32}
              height={32}
              unoptimized
              className="h-8 w-8 shrink-0 rounded-full object-cover"
            />
          ) : (
            <span
              aria-hidden="true"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground"
            >
              {initial}
            </span>
          )}
          <span className={cn("min-w-0", compact && "sr-only")}>
            {name && <span className="block truncate text-sm font-medium">{name}</span>}
            <span className="block truncate text-xs text-muted-foreground">
              {email ?? "Signed in"}
            </span>
          </span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" side="top" className="w-56">
        <DropdownMenuItem asChild>
          <Link href="/settings" className="cursor-pointer">
            <Settings />
            Settings &amp; privacy
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/privacy" className="cursor-pointer">
            <ShieldCheck />
            Privacy notice
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
