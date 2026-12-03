import Link from "next/link";
import { LegalLinks } from "@/features/legal";

export default function MarketingPage() {
  return (
    <main
      id="main-content"
      className="mx-auto flex min-h-screen max-w-3xl flex-col items-center justify-center gap-6 px-6 py-12 text-center"
    >
      <div className="space-y-4">
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          MedQuiz AI
        </h1>
        <p className="max-w-xl text-lg text-muted-foreground">
          Your AI-powered medical study workspace.
        </p>
        <p className="mx-auto max-w-xl text-sm leading-6 text-muted-foreground">
          Independent study practice only. AI-generated content may be
          inaccurate; this is not medical advice or official board-exam
          material.
        </p>
      </div>
      <div className="flex flex-wrap justify-center gap-4">
        <Link
          href="/auth/sign-up"
          className="rounded-md bg-primary px-4 py-2 text-primary-foreground"
        >
          Create account
        </Link>
        <Link href="/auth/login" className="rounded-md border px-4 py-2">
          Log in
        </Link>
      </div>
      <LegalLinks className="justify-center text-sm text-muted-foreground" />
    </main>
  );
}
