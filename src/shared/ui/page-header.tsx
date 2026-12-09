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
        <h1 className="break-words font-heading text-3xl tracking-tight sm:text-4xl">
          {title}
        </h1>
        {actions}
      </div>
    </header>
  );
}
