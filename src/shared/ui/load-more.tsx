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
      >
        {loading && <LoaderCircle className="animate-spin" />}
        {loading ? "Loading..." : "Load more"}
      </Button>
    </div>
  );
}
