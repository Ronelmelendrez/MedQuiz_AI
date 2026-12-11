import * as React from "react";
import Link from "next/link";
import { ArrowLeft, ChevronRight } from "lucide-react";

import { cn } from "@/shared/lib/utils";

export type BreadcrumbItem = {
  label: string;
  href?: string;
  truncate?: boolean;
};

export function Breadcrumb({
  items,
  className,
}: {
  items: BreadcrumbItem[];
  className?: string;
}) {
  const backItem = items.length > 1 ? items[items.length - 2] : null;

  return (
    <nav aria-label="Breadcrumb" className={cn("min-w-0", className)}>
      {backItem?.href && (
        <Link
          href={backItem.href}
          className="inline-flex min-h-8 items-center text-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:hidden"
        >
          <ArrowLeft className="mr-1 h-3.5 w-3.5" aria-hidden />
          Back to {backItem.label}
        </Link>
      )}
      <ol className="hidden min-w-0 items-center gap-1.5 text-xs sm:flex sm:text-sm">
        {items.map((item, index) => {
          const isCurrent = index === items.length - 1;
          return (
            <React.Fragment key={`${item.href ?? item.label}-${index}`}>
              {index > 0 && (
                <li
                  aria-hidden="true"
                  className={cn(
                    "shrink-0 text-muted-foreground",
                    index === items.length - 1 ? "flex" : "hidden sm:flex",
                  )}
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </li>
              )}
              <li
                className={cn(
                  "min-w-0",
                  index > 0 &&
                    index < items.length - 1 &&
                    "hidden sm:list-item",
                  isCurrent
                    ? "font-medium text-foreground"
                    : "text-muted-foreground",
                )}
                {...(isCurrent ? { "aria-current": "page" } : {})}
              >
                {isCurrent || !item.href ? (
                  <span
                    className={cn(
                      "block",
                      item.truncate && "max-w-28 truncate sm:max-w-48",
                    )}
                    title={item.truncate ? item.label : undefined}
                  >
                    {item.label}
                  </span>
                ) : (
                  <Link
                    href={item.href}
                    className={cn(
                      "block transition-colors hover:text-foreground",
                      item.truncate && "max-w-28 truncate sm:max-w-48",
                    )}
                    title={item.truncate ? item.label : undefined}
                  >
                    {item.label}
                  </Link>
                )}
              </li>
            </React.Fragment>
          );
        })}
      </ol>
    </nav>
  );
}
