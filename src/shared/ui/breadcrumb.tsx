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
  collapseMiddle = false,
}: {
  items: BreadcrumbItem[];
  className?: string;
  /**
   * Header usage: the trail shares a row with search/actions, so below `lg`
   * middle items collapse to an ellipsis (full trail stays in the DOM for
   * screen readers via sr-only text) instead of wrapping or squeezing.
   */
  collapseMiddle?: boolean;
}) {
  const backItem = items.length > 1 ? items[items.length - 2] : null;
  const hasCollapsed = collapseMiddle && items.length > 2;

  return (
    <nav aria-label="Breadcrumb" className={cn("min-w-0", className)}>
      {backItem?.href && (
        <Link
          href={backItem.href}
          className="inline-flex min-h-8 min-w-0 max-w-full items-center text-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:hidden"
        >
          <ArrowLeft className="mr-1 h-3.5 w-3.5 shrink-0" aria-hidden />
          <span className="truncate">
            Back to {backItem.label}
          </span>
        </Link>
      )}
      <ol className="hidden min-w-0 flex-nowrap items-center gap-1.5 overflow-hidden whitespace-nowrap text-sm sm:flex">
        {items.map((item, index) => {
          const isFirst = index === 0;
          const isCurrent = index === items.length - 1;
          const isMiddle = !isFirst && !isCurrent;
          // Separators before hidden middle items hide with them below `lg`.
          const separatorHidden =
            collapseMiddle && isMiddle;

          const labelClass = cn(
            "block truncate",
            // Non-current items yield space first; current page takes the
            // remaining width and ellipsizes instead of wrapping.
            isCurrent ? "max-w-full" : "max-w-40 lg:max-w-56",
          );

          return (
            <React.Fragment key={`${item.href ?? item.label}-${index}`}>
              {index > 0 && (
                <li
                  aria-hidden="true"
                  className={cn(
                    "flex shrink-0 items-center text-muted-foreground/60",
                    (separatorHidden || (hasCollapsed && isCurrent)) &&
                      "hidden lg:flex",
                  )}
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </li>
              )}

              {/* Ellipsis stands in for collapsed middle items below `lg`. */}
              {hasCollapsed && isCurrent && (
                <>
                  <li
                    aria-hidden="true"
                    className="flex shrink-0 items-center text-muted-foreground/60 lg:hidden"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </li>
                  <li
                    aria-hidden="true"
                    className="shrink-0 px-0.5 text-muted-foreground lg:hidden"
                  >
                    …
                  </li>
                  <li
                    aria-hidden="true"
                    className="flex shrink-0 items-center text-muted-foreground/60 lg:hidden"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </li>
                </>
              )}

              <li
                className={cn(
                  "min-w-0 shrink",
                  isCurrent && "flex-1",
                  isMiddle &&
                    (collapseMiddle ? "hidden lg:list-item" : "hidden sm:list-item"),
                  isCurrent
                    ? "font-medium text-foreground"
                    : "text-muted-foreground",
                )}
                {...(isCurrent ? { "aria-current": "page" } : {})}
              >
                {isCurrent || !item.href ? (
                  <span className={labelClass} title={item.label}>
                    {item.label}
                  </span>
                ) : (
                  <Link
                    href={item.href}
                    className={cn(
                      labelClass,
                      "transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    )}
                    title={item.label}
                  >
                    {item.label}
                  </Link>
                )}
              </li>
            </React.Fragment>
          );
        })}
      </ol>
      {/* Screen readers still get the full trail when middle items collapse. */}
      {hasCollapsed && (
        <span className="sr-only">
          {items.slice(1, -1).map((item) => item.label).join(", ")}
        </span>
      )}
    </nav>
  );
}
