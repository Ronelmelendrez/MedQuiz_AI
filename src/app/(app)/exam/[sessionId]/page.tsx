import { Suspense } from "react";

async function ExamSession({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId } = await params;

  return (
    <section>
      <h1 className="text-2xl font-semibold">Exam session</h1>
      <p className="mt-2 text-muted-foreground">
        Exam session {sessionId} will appear here.
      </p>
    </section>
  );
}

export default async function ExamPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  return (
    <Suspense fallback={<p>Loading exam session...</p>}>
      <ExamSession params={params} />
    </Suspense>
  );
}
