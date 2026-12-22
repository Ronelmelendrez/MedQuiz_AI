import type { ReactNode } from "react";
import { Breadcrumb, type BreadcrumbItem } from "./breadcrumb";

export function PageHeader({
  title,
  actions,
  breadcrumb,
}: {
  title: ReactNode;
  actions?: ReactNode;
  breadcrumb?: BreadcrumbItem[];
}) {
  return (
    <header className="space-y-3">
      {breadcrumb && breadcrumb.length > 0 && <Breadcrumb items={breadcrumb} />}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <h1
          className="text-4xl font-semibold break-words tracking-[0.01em] text-[var(--ink)] uppercase"
          style={{ fontFamily: "var(--font-rubric), sans-serif" }}
        >
          {title}
        </h1>
        {actions}
      </div>
    </header>
  );
}
