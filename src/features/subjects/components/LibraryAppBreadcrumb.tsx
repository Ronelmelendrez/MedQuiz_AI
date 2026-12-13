"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { getLibraryBreadcrumbAction } from "../actions/getLibraryBreadcrumb";
import type { BreadcrumbItem } from "@/shared/ui/breadcrumb";
import { Breadcrumb } from "@/shared/ui/breadcrumb";

export function LibraryAppBreadcrumb() {
  const pathname = usePathname();
  const [items, setItems] = useState<BreadcrumbItem[] | null>(null);
  const isSubjectPath =
    pathname.startsWith("/subjects") || pathname.startsWith("/library");

  useEffect(() => {
    if (!isSubjectPath) {
      setItems(null);
      return;
    }

    let active = true;
    setItems(null);
    void getLibraryBreadcrumbAction(pathname)
      .then((result) => {
        if (!active) return;
        if (!result.ok) {
          console.error("Could not load library breadcrumb.", result.error);
          setItems([]);
          return;
        }
        setItems(result.value);
      })
      .catch((error: unknown) => {
        if (!active) return;
        console.error("Could not load library breadcrumb.", error);
        setItems([]);
      });

    return () => {
      active = false;
    };
  }, [isSubjectPath, pathname]);

  if (!isSubjectPath) return null;

  if (!items) {
    return (
      <span className="hidden min-w-0 truncate text-sm text-muted-foreground lg:block">
        Subjects
      </span>
    );
  }

  if (items.length === 0) return null;
  return (
    <Breadcrumb items={items} className="min-w-0 flex-1" collapseMiddle />
  );
}
