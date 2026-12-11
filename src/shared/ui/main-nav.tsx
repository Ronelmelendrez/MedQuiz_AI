"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  ClipboardList,
  History,
  LayoutDashboard,
  Settings,
  Sparkles,
  type LucideIcon,
} from "lucide-react";

import { cn } from "@/shared/lib/utils";

type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
};

const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/subjects", label: "Subjects", icon: BookOpen },
  { href: "/generate", label: "Generate quiz", icon: Sparkles },
  { href: "/history", label: "Quiz history", icon: History },
  { href: "/settings", label: "Settings & privacy", icon: Settings },
];

export function MainNav({
  className,
  onNavigate,
  isAdmin = false,
  collapsed = false,
}: {
  className?: string;
  onNavigate?: () => void;
  isAdmin?: boolean;
  collapsed?: boolean;
}) {
  const pathname = usePathname();
  const navItems = isAdmin
    ? [
        ...NAV_ITEMS,
        {
          href: "/admin/reports",
          label: "Reported questions",
          icon: ClipboardList,
        },
      ]
    : NAV_ITEMS;

  return (
    <nav
      aria-label="Primary"
      className={cn("flex items-center gap-1", className)}
    >
      {navItems.map(({ href, label, icon: Icon }) => {
        const isActive = pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            aria-current={isActive ? "page" : undefined}
            onClick={onNavigate}
            className={cn(
              "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              collapsed && "w-12 justify-center px-0",
              isActive
                ? "bg-muted text-foreground"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
            title={collapsed ? label : undefined}
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span className={collapsed ? "sr-only" : undefined}>{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
