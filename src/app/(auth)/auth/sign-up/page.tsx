import { Suspense } from "react";
import { AuthPageShell, getSafeNextPath, SignUpForm } from "@/features/auth";
import { OrbitLoader } from "@/shared/ui/orbit-loader";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sign up",
  description:
    "Create a MedQuiz AI account for AI-powered medical quiz practice and review.",
};

async function SignUpPageContent({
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
      <SignUpForm next={next} />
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
          <OrbitLoader size={88} label="Loading sign up" />
        </div>
      }
    >
      <SignUpPageContent searchParams={searchParams} />
    </Suspense>
  );
}
