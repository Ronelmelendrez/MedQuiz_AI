import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/server/supabase/server";
import { getExamSessionRepository } from "@/features/exam-session/server";
import { ExamView } from "@/features/exam-session";

export const metadata: Metadata = {
  title: "Exam",
  description:
    "Complete your focused MedQuiz AI practice session and submit your answers.",
};

async function ExamPageContent({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  await connection();
  const { sessionId } = await params;
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect("/auth/login");

  let exam: Awaited<ReturnType<typeof getExamSessionRepository>>;
  try {
    exam = await getExamSessionRepository(userId, sessionId);
  } catch {
    redirect("/dashboard");
  }

  if (exam.session.submitted_at) {
    redirect(`/review/${sessionId}`);
  }

  return (
    <ExamView
      sessionId={sessionId}
      questions={exam.questions}
      initialAnswers={exam.answers}
      initialRemainingSeconds={exam.remainingSeconds}
    />
  );
}

export default function ExamPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <p aria-live="polite" className="text-muted-foreground">
          Loading your exam...
        </p>
      }
    >
      <ExamPageContent params={params} />
    </Suspense>
  );
}
