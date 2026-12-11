import Link from "next/link";
import { Button } from "@/shared/ui/button";

export default function LibraryNotFound() {
  return (
    <section className="mx-auto max-w-lg space-y-4 py-12 text-center">
      <h1 className="text-2xl font-semibold">Library item not found</h1>
      <p className="text-sm text-muted-foreground">
        This subject, topic, or material is unavailable in your library.
      </p>
      <Button asChild>
        <Link href="/library">Back to library</Link>
      </Button>
    </section>
  );
}
