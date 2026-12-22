import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { Barlow_Condensed, Libre_Franklin } from "next/font/google";
import shellStyles from "@/shared/ui/app-shell.module.css";

const rubric = Barlow_Condensed({
  variable: "--font-rubric",
  display: "swap",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

const sheet = Libre_Franklin({
  variable: "--font-sheet",
  display: "swap",
  subsets: ["latin"],
  weight: ["400", "600", "700"],
});
import { SignOutButton } from "@/features/auth";
import { getAdminRole } from "@/features/admin-reports";
import { createClient } from "@/server/supabase/server";
import { BrandLink } from "@/shared/ui/brand";
import { DesktopSidebar } from "@/shared/ui/desktop-sidebar";
import { MobileNav } from "@/shared/ui/mobile-nav";
import { PageTitle } from "@/shared/ui/page-title";
import { LibraryAppBreadcrumb } from "@/features/subjects";
import { ThemeToggle } from "@/shared/ui/theme-toggle";
import { UserChip } from "@/shared/ui/user-chip";
import { LegalLinks } from "@/features/legal";
import { HeaderSearch } from "@/features/search";
import { RealtimeNotifications } from "./realtime-notifications";
import { ToastViewport } from "@/shared/ui/toast-viewport";
import { getSidebarSubjects } from "@/features/subjects";

export const instant = false;

async function AuthenticatedApp({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  await connection();
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();

  if (!data?.claims) {
    redirect("/auth/login");
  }

  const claims = data.claims as {
    email?: string;
    user_metadata?: {
      avatar_url?: string;
      picture?: string;
      full_name?: string;
      name?: string;
    };
  };
  const email = claims.email ?? null;
  const name =
    claims.user_metadata?.full_name ??
    claims.user_metadata?.name ??
    null;
  const avatarUrl =
    claims.user_metadata?.avatar_url ??
    claims.user_metadata?.picture ??
    null;
  const userId = data.claims.sub;
  if (typeof userId !== "string") {
    redirect("/auth/login");
  }

  const isAdmin = await getAdminRole(userId);
  const sidebarSubjects = await getSidebarSubjects();

  return (
    <div
      className={`${shellStyles.shell} ${rubric.variable} ${sheet.variable} flex min-h-screen`}
      style={{ fontFamily: "var(--font-sheet), sans-serif" }}
    >
      <DesktopSidebar
        email={email}
        name={name}
        avatarUrl={avatarUrl}
        isAdmin={isAdmin}
        subjects={sidebarSubjects}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 min-w-0 items-center gap-3 border-b-2 border-[var(--ink)] bg-[var(--paper)] px-4 sm:gap-4 sm:px-6">
          <MobileNav
            isAdmin={isAdmin}
            subjects={sidebarSubjects}
            footer={
              <>
                <UserChip
                  email={email}
                  name={name}
                  avatarUrl={avatarUrl}
                  className="w-full px-3 pb-2"
                />
                <SignOutButton />
              </>
            }
          />
          <BrandLink className="lg:hidden" />
          <PageTitle />
          <LibraryAppBreadcrumb />
          <HeaderSearch className="md:ml-auto" />
          <div className="ml-auto shrink-0 md:ml-0">
            <ThemeToggle />
          </div>
        </header>

        <main id="main-content" className="flex-1 px-4 py-8 sm:px-6 lg:px-8">
          {children}
        </main>

        <footer className="border-t border-[var(--rule)] px-4 py-5 text-xs text-[var(--ink-soft)] sm:px-6 lg:px-8">
          <div className="flex flex-col items-center justify-between gap-2 sm:flex-row">
            <p>© MedQuiz AI</p>
            <p className="text-center">
              Independent AI study practice—not official board-exam material or
              medical advice.
            </p>
            <LegalLinks className="justify-center" />
          </div>
        </footer>
      </div>
      <ToastViewport />
      <RealtimeNotifications userId={userId} />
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
