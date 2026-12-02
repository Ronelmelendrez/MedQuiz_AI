import { Stethoscope } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { SignOutButton } from "@/features/auth";
import { createClient } from "@/server/supabase/server";
import { MainNav } from "@/shared/ui/main-nav";
import { ThemeToggle } from "@/shared/ui/theme-toggle";

async function AuthenticatedApp({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();

  if (!data?.claims) {
    redirect("/auth/login");
  }

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 border-b bg-background">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4 sm:px-6">
          <Link
            href="/dashboard"
            className="flex shrink-0 items-center gap-2.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span
              aria-hidden="true"
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm"
            >
              <Stethoscope className="h-4 w-4" />
            </span>
            <span className="font-heading text-lg font-semibold tracking-tight">
              MedQuiz <span className="text-primary">AI</span>
            </span>
          </Link>

          <div className="hidden md:block">
            <MainNav />
          </div>

          <div className="ml-auto flex items-center gap-1.5">
            <SignOutButton />
            <ThemeToggle />
          </div>
        </div>

        <div className="border-t md:hidden">
          <MainNav className="overflow-x-auto px-4 py-1.5" />
        </div>
      </header>

      <main
        id="main-content"
        className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10"
      >
        {children}
      </main>

      <footer className="border-t">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-1 px-4 py-5 text-xs text-muted-foreground sm:flex-row sm:px-6">
          <p>© {new Date().getFullYear()} MedQuiz AI</p>
          <p>Your AI-powered medical study workspace</p>
        </div>
      </footer>
    </div>
  );
}

export default function AppLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <Suspense
      fallback={
        <main
          id="main-content"
          className="mx-auto max-w-6xl px-4 py-8 sm:px-6"
        />
      }
    >
      <AuthenticatedApp>{children}</AuthenticatedApp>
    </Suspense>
  );
}
