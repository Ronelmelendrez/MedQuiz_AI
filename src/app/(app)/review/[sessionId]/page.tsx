import { Suspense } from "react";

async function ReviewSession({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId } = await params;

  return (
    <section>
      <h1 className="text-2xl font-semibold">Review results</h1>
      <p className="mt-2 text-muted-foreground">
        Review for session {sessionId} will appear here.
      </p>
    </section>
  );
}

export default async function ReviewPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  return (
    <Suspense fallback={<p>Loading review...</p>}>
      <ReviewSession params={params} />
    </Suspense>
  );
}
