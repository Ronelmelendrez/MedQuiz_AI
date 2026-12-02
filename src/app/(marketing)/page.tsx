import Link from "next/link";

export default function MarketingPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col items-center justify-center gap-6 px-6 text-center">
      <h1 className="text-4xl font-bold tracking-tight">MedQuiz AI</h1>
      <p className="max-w-xl text-lg text-muted-foreground">
        Your AI-powered medical study workspace.
      </p>
      <div className="flex gap-4">
        <Link
          href="/auth/sign-up"
          className="rounded-md bg-primary px-4 py-2 text-primary-foreground"
        >
          Create account
        </Link>
        <Link
          href="/auth/login"
          className="rounded-md border px-4 py-2"
        >
          Log in
        </Link>
      </div>
    </main>
  );
}
