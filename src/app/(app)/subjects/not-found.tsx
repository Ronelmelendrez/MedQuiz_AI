import Link from "next/link";
import { Button } from "@/shared/ui/button";

export default function SubjectNotFound() {
  return (
    <section className="space-y-3">
      <h1 className="font-heading text-2xl">Subject not found</h1>
      <p className="text-sm text-muted-foreground">
        This subject or topic is unavailable.
      </p>
      <Button asChild variant="outline">
        <Link href="/subjects">Back to subjects</Link>
      </Button>
    </section>
  );
}
