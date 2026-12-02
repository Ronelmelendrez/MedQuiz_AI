"use client";

import { useEffect, useState, useTransition } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { Checkbox } from "@/shared/ui/checkbox";
import { extractMaterialOutlineAction } from "../actions/extractOutline";
import { saveMaterialOutlineAction } from "../actions/saveOutline";
import type { MaterialOutline, OutlineItem } from "../schemas/outline";

type OutlineEditorProps = {
  materialId: string;
  materialName: string;
  initialOutline: MaterialOutline | null;
};

export function OutlineEditor({
  materialId,
  materialName,
  initialOutline,
}: OutlineEditorProps) {
  const [items, setItems] = useState<OutlineItem[]>(
    initialOutline?.items ?? [],
  );
  const [status, setStatus] = useState(initialOutline?.status ?? "draft");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    setItems(initialOutline?.items ?? []);
    setStatus(initialOutline?.status ?? "draft");
  }, [initialOutline]);

  function extract() {
    setError(null);
    startTransition(async () => {
      const result = await extractMaterialOutlineAction({ materialId });
      if (!result.ok) {
        setError(result.error.message);
        return;
      }
      setItems(result.value.items);
      setStatus(result.value.status);
    });
  }

  function save(confirm: boolean) {
    setError(null);
    startTransition(async () => {
      const result = await saveMaterialOutlineAction({
        materialId,
        items,
        confirm,
      });
      if (!result.ok) {
        setError(result.error.message);
        return;
      }
      setStatus(confirm ? "confirmed" : "draft");
    });
  }

  function updateItem(index: number, updates: Partial<OutlineItem>) {
    setItems((current) =>
      current.map((item, itemIndex) =>
        itemIndex === index ? { ...item, ...updates } : item,
      ),
    );
  }

  return (
    <div className="mt-6 rounded-[10px] border bg-card p-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="font-mono text-xs uppercase text-muted-foreground">
            Topic outline
          </p>
          <h3 className="mt-1 font-heading text-lg">{materialName}</h3>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={extract}
          disabled={isPending}
        >
          {isPending ? "Extracting..." : "Extract outline"}
        </Button>
      </div>

      {error && (
        <p className="mt-3 text-sm text-destructive" role="alert">
          {error}
        </p>
      )}

      {items.length === 0 ? (
        <p className="mt-5 text-sm text-muted-foreground">
          No outline yet. Extract one from the document or add a topic below.
        </p>
      ) : (
        <div className="mt-5 space-y-2">
          {items.map((item, index) => (
            <div
              key={`${item.title}-${index}`}
              className="grid grid-cols-[24px_minmax(0,1fr)_auto] items-center gap-2"
            >
              <Checkbox
                checked={item.selected}
                onCheckedChange={(checked) =>
                  updateItem(index, { selected: checked === true })
                }
                aria-label={`Select ${item.title}`}
              />
              <Input
                value={item.title}
                onChange={(event) =>
                  updateItem(index, { title: event.target.value })
                }
                aria-label={`Outline topic ${index + 1}`}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Remove ${item.title}`}
                onClick={() =>
                  setItems((current) =>
                    current.filter((_, itemIndex) => itemIndex !== index),
                  )
                }
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ))}
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <Button
          type="button"
          variant="ghost"
          onClick={() =>
            setItems((current) => [
              ...current,
              {
                title: `Topic ${current.length + 1}`,
                startPage: null,
                endPage: null,
                selected: true,
              },
            ])
          }
        >
          <Plus className="h-4 w-4" />
          Add topic
        </Button>
        <div className="flex items-center gap-2">
          {status === "confirmed" && (
            <span className="rounded-full bg-primary/10 px-2 py-1 text-xs text-primary">
              Confirmed
            </span>
          )}
          <Button
            type="button"
            variant="outline"
            disabled={isPending || items.length === 0}
            onClick={() => save(false)}
          >
            Save draft
          </Button>
          <Button
            type="button"
            disabled={isPending || items.length === 0}
            onClick={() => save(true)}
          >
            Confirm outline
          </Button>
        </div>
      </div>
    </div>
  );
}
