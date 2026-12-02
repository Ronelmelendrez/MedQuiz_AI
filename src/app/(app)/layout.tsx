import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { createClient } from "@/server/supabase/server";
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
    <div className="min-h-screen">
      <header className="border-b">
        <nav className="mx-auto flex max-w-5xl items-center gap-6 px-6 py-4">
          <Link href="/dashboard" className="font-semibold">
            MedQuiz AI
          </Link>
          <Link href="/library">Library</Link>
          <Link href="/generate">Generate quiz</Link>
          <div className="ml-auto">
            <ThemeToggle />
          </div>
        </nav>
      </header>
      <main id="main-content" className="mx-auto max-w-5xl px-6 py-8">
        {children}
      </main>
    </div>
  );
}

export default function AppLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <Suspense fallback={<main className="mx-auto max-w-5xl px-6 py-8" />}>
      <AuthenticatedApp>{children}</AuthenticatedApp>
    </Suspense>
  );
}
