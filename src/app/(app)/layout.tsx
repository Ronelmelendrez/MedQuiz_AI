import { redirect } from "next/navigation";
import { Suspense } from "react";
import { SignOutButton } from "@/features/auth";
import { createClient } from "@/server/supabase/server";
import { BrandLink } from "@/shared/ui/brand";
import { MainNav } from "@/shared/ui/main-nav";
import { MobileNav } from "@/shared/ui/mobile-nav";
import { PageTitle } from "@/shared/ui/page-title";
import { ThemeToggle } from "@/shared/ui/theme-toggle";
import { UserChip } from "@/shared/ui/user-chip";
import { LegalLinks } from "@/features/legal";

export const instant = false;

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

  const email = (data.claims as { email?: string }).email ?? null;
  const userId = data.claims.sub;
  if (typeof userId !== "string") {
    redirect("/auth/login");
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", userId)
    .maybeSingle();
  if (profileError) throw profileError;
  const isAdmin = profile?.role === "admin";

  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r bg-card lg:flex">
        <div className="flex h-16 items-center border-b px-5">
          <BrandLink />
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4" aria-label="Sidebar">
          <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Study
          </p>
          <MainNav className="flex-col items-stretch gap-1" isAdmin={isAdmin} />
        </nav>

        <div className="border-t p-3">
          <UserChip email={email} className="px-3 pb-2" />
          <SignOutButton />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b bg-background px-4 sm:px-6">
          <MobileNav
            isAdmin={isAdmin}
            footer={
              <>
                <UserChip email={email} className="px-3 pb-2" />
                <SignOutButton />
              </>
            }
          />
          <BrandLink className="lg:hidden" />
          <PageTitle />
          <div className="ml-auto">
            <ThemeToggle />
          </div>
        </header>

        <main id="main-content" className="flex-1 px-4 py-8 sm:px-6 lg:px-8">
          {children}
        </main>

        <footer className="border-t px-4 py-5 text-xs text-muted-foreground sm:px-6 lg:px-8">
          <div className="flex flex-col items-center justify-between gap-2 sm:flex-row">
            <p>© {new Date().getFullYear()} MedQuiz AI</p>
            <p className="text-center">
              Independent AI study practice—not official board-exam material or
              medical advice.
            </p>
            <LegalLinks className="justify-center" />
          </div>
        </footer>
      </div>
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
