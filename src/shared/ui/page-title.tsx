"use client";

import { usePathname } from "next/navigation";

const PAGE_TITLES: Record<string, string> = {
  "/dashboard": "Dashboard",
  "/history": "Quiz history",
  "/library": "Subjects",
  "/subjects": "Subjects",
  "/generate": "Generate quiz",
  "/materials/new": "Add material",
  "/admin/reports": "Reported questions",
};

function titleFromPathname(pathname: string) {
  const known = PAGE_TITLES[pathname];
  if (known) return known;
  if (pathname.startsWith("/library/")) return "Subjects";

  const segment = pathname.split("/").filter(Boolean).pop();
  if (!segment) return "";
  return decodeURIComponent(segment)
    .replace(/[-_]+/g, " ")
    .replace(/\b[a-z]/g, (char) => char.toUpperCase());
}

export function PageTitle() {
  const pathname = usePathname();
  if (pathname.startsWith("/library") || pathname.startsWith("/subjects"))
    return null;

  const title = titleFromPathname(pathname);

  if (!title) return null;

  return (
    <p className="hidden min-w-0 truncate text-sm text-muted-foreground lg:block">
      {title}
    </p>
  );
}
