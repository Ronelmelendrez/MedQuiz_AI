import { Suspense } from "react";
import { AuthPageShell, getSafeNextPath, LoginForm } from "@/features/auth";
import { OrbitLoader } from "@/shared/ui/orbit-loader";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Log in",
  description:
    "Log in to your MedQuiz AI workspace to continue your medical study practice.",
};

async function LoginPageContent({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const params = await searchParams;
  const next = getSafeNextPath(
    typeof params.next === "string" ? params.next : undefined,
  );

  return (
    <AuthPageShell>
      <LoginForm next={next} />
    </AuthPageShell>
  );
}

export default function Page({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  return (
    <Suspense
      fallback={
        <div
          className="flex min-h-[50vh] items-center justify-center"
          aria-busy="true"
        >
          <OrbitLoader size={88} label="Loading sign in" />
        </div>
      }
    >
      <LoginPageContent searchParams={searchParams} />
    </Suspense>
  );
}
