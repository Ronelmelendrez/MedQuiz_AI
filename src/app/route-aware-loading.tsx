"use client";

import { usePathname } from "next/navigation";
import { OrbitLoader } from "@/shared/ui/orbit-loader";

export function RouteAwareLoading() {
  const pathname = usePathname();
  const isLanding = pathname === "/";
  const isAuth = pathname === "/auth" || pathname.startsWith("/auth/");
  const isDashboard = pathname === "/dashboard";

  if (isLanding || isAuth || isDashboard) {
    return (
      <main
        id="main-content"
        className="flex min-h-screen items-center justify-center bg-background"
        aria-busy="true"
      >
        <OrbitLoader
          size={88}
          label={
            isDashboard
              ? "Loading your dashboard"
              : isAuth
                ? "Loading sign in"
                : "Loading MedQuiz AI"
          }
        />
      </main>
    );
  }

  return (
    <main
      id="main-content"
      className="mx-auto min-h-screen max-w-6xl px-4 py-8 sm:px-6 lg:px-8"
      aria-live="polite"
    >
      <span className="sr-only">Loading page...</span>
      <div className="space-y-6" aria-hidden="true">
        <div className="space-y-3">
          <div className="h-3 w-32 animate-pulse rounded bg-muted" />
          <div className="h-10 w-72 max-w-full animate-pulse rounded bg-muted" />
          <div className="h-4 w-96 max-w-full animate-pulse rounded bg-muted" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="h-40 animate-pulse rounded-xl bg-muted" />
          <div className="h-40 animate-pulse rounded-xl bg-muted" />
          <div className="h-40 animate-pulse rounded-xl bg-muted sm:col-span-2 lg:col-span-1" />
        </div>
        <div className="h-72 animate-pulse rounded-xl bg-muted" />
      </div>
    </main>
  );
}
