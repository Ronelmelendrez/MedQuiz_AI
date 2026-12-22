"use client";

import { useState } from "react";
import { LoaderCircle } from "lucide-react";
import { Button } from "@/shared/ui/button";

export function LoadMore({
  onLoadMore,
  hasMore,
}: {
  onLoadMore: () => Promise<boolean>;
  hasMore: boolean;
}) {
  const [loading, setLoading] = useState(false);

  async function handleLoadMore() {
    setLoading(true);
    try {
      await onLoadMore();
    } finally {
      setLoading(false);
    }
  }

  if (!hasMore) return null;

  return (
    <div className="flex justify-center py-2">
      <Button
        type="button"
        variant="outline"
        onClick={handleLoadMore}
        disabled={loading}
        className="rounded-none border-[var(--ink)] bg-[var(--paper)] font-[family-name:var(--font-rubric)] font-bold tracking-[0.08em] uppercase shadow-none hover:bg-[var(--paper-deep)]"
      >
        {loading && <LoaderCircle className="animate-spin" />}
        {loading ? "Loading..." : "Load more"}
      </Button>
    </div>
  );
}
