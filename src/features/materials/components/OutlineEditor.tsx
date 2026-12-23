"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  FileStack,
  ListChecks,
  Plus,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { Checkbox } from "@/shared/ui/checkbox";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/ui/card";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";
import type { Material, MaterialStatus } from "../schemas/material";
import { extractMaterialOutlineAction } from "../actions/extractOutline";
import { processTextMaterialAction } from "../actions/processTextMaterial";
import { saveMaterialOutlineAction } from "../actions/saveOutline";
import type { MaterialOutline, OutlineItem } from "../schemas/outline";

type OutlineEditorProps = {
  materialId: string;
  materialName: string;
  materialStatus: MaterialStatus;
  sourceType: Material["sourceType"];
  pageCount: number | null;
  initialOutline: MaterialOutline | null;
};

export function OutlineEditor({
  materialId,
  materialName,
  materialStatus,
  sourceType,
  pageCount,
  initialOutline,
}: OutlineEditorProps) {
  const router = useRouter();
  const [items, setItems] = useState<OutlineItem[]>(
    initialOutline?.items ?? [],
  );
  const [status, setStatus] = useState(initialOutline?.status ?? "draft");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const selectedCount = useMemo(
    () => items.filter((item) => item.selected).length,
    [items],
  );

  useEffect(() => {
    setItems(initialOutline?.items ?? []);
    setStatus(initialOutline?.status ?? "draft");
  }, [initialOutline]);

  function extract() {
    setError(null);
    startTransition(async () => {
      const result =
        sourceType === "text"
          ? await processTextMaterialAction({ materialId })
          : await extractMaterialOutlineAction({ materialId });
      if (!result.ok) {
        setError(result.error.message);
        return;
      }
      setItems(result.value.items);
      setStatus(result.value.status);
      router.refresh();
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
      router.refresh();
    });
  }

  function updateItem(index: number, updates: Partial<OutlineItem>) {
    setItems((current) =>
      current.map((item, itemIndex) =>
        itemIndex === index ? { ...item, ...updates } : item,
      ),
    );
  }

  function updatePage(
    index: number,
    field: "startPage" | "endPage",
    value: string,
  ) {
    updateItem(index, { [field]: value ? Number(value) : null });
  }

  function setAllSelected(selected: boolean) {
    setItems((current) => current.map((item) => ({ ...item, selected })));
  }

  return (
    <Card className="shadow-sm">
      <CardHeader className="flex-row items-start gap-3 space-y-0">
        <span
          aria-hidden="true"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
        >
          <FileStack className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-lg">Review topic outline</CardTitle>
            <Badge
              variant={status === "confirmed" ? "default" : "secondary"}
              className="capitalize"
            >
              {status}
            </Badge>
          </div>
          <CardDescription className="mt-1">
            {sourceType === "text"
              ? "Confirm the extracted topics and choose which sections can be used for quiz questions. Citations use section names instead of page numbers."
              : "Confirm the extracted topics, adjust page ranges, and choose which sections can be used for quiz questions."}
          </CardDescription>
        </div>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="flex flex-col justify-between gap-3 rounded-lg border bg-muted/30 p-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-medium">{materialName}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {sourceType === "text"
                ? `Pasted text · ${selectedCount} of ${items.length} sections selected`
                : pageCount
                  ? `${pageCount} pages · ${selectedCount} of ${items.length} sections selected`
                  : `${selectedCount} of ${items.length} sections selected`}
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={extract}
            disabled={
              isPending || (sourceType === "text" && materialStatus === "ready")
            }
          >
            <RefreshCw className={isPending ? "animate-spin" : undefined} />
            {isPending
              ? sourceType === "text"
                ? "Processing text..."
                : "Extracting outline..."
              : sourceType === "text"
                ? materialStatus === "ready"
                  ? "Text processing complete"
                  : "Resume text processing"
                : materialStatus === "parsing"
                  ? "Resume extraction"
                  : "Re-extract outline"}
          </Button>
        </div>

        {error && (
          <p
            className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
            role="alert"
          >
            {error}
          </p>
        )}

        {items.length === 0 ? (
          <div className="rounded-lg border border-dashed bg-muted/30 px-5 py-10 text-center">
            <p className="font-medium">No topic outline yet</p>
            <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
              Extract an outline from this material, then review and confirm the
              sections before using them in a quiz.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-sm font-semibold">Sections</h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  Select at least one section to confirm this outline.
                </p>
              </div>
              <div className="flex gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setAllSelected(true)}
                  disabled={isPending || selectedCount === items.length}
                >
                  <ListChecks />
                  Select all
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setAllSelected(false)}
                  disabled={isPending || selectedCount === 0}
                >
                  Clear
                </Button>
              </div>
            </div>

            <ul className="max-h-[34rem] space-y-3 overflow-y-auto contain-paint pr-1">
              {items.map((item, index) => (
                <li
                  key={`${item.title}-${index}`}
                  className="grid grid-cols-[24px_minmax(0,1fr)_auto] gap-x-3 gap-y-3 rounded-xl border bg-card p-3 sm:p-4"
                >
                  <Checkbox
                    checked={item.selected}
                    onCheckedChange={(checked) =>
                      updateItem(index, { selected: checked === true })
                    }
                    aria-label={`Include ${item.title} in quiz sources`}
                    className="mt-2"
                    disabled={isPending}
                  />
                  <div className="grid gap-2">
                    <Label
                      htmlFor={`outline-title-${index}`}
                      className="sr-only"
                    >
                      Section title
                    </Label>
                    <Input
                      id={`outline-title-${index}`}
                      value={item.title}
                      onChange={(event) =>
                        updateItem(index, { title: event.target.value })
                      }
                      aria-label={`Outline topic ${index + 1}`}
                      maxLength={120}
                      disabled={isPending}
                    />
                    {sourceType === "file" && (
                      <div className="col-start-1 grid grid-cols-2 gap-3">
                        <div className="grid gap-1">
                          <Label
                            htmlFor={`outline-start-${index}`}
                            className="text-xs text-muted-foreground"
                          >
                            Start page
                          </Label>
                          <Input
                            id={`outline-start-${index}`}
                            type="number"
                            min={1}
                            max={pageCount ?? undefined}
                            step={1}
                            value={item.startPage ?? ""}
                            onChange={(event) =>
                              updatePage(index, "startPage", event.target.value)
                            }
                            disabled={isPending}
                          />
                        </div>
                        <div className="grid gap-1">
                          <Label
                            htmlFor={`outline-end-${index}`}
                            className="text-xs text-muted-foreground"
                          >
                            End page
                          </Label>
                          <Input
                            id={`outline-end-${index}`}
                            type="number"
                            min={1}
                            max={pageCount ?? undefined}
                            step={1}
                            value={item.endPage ?? ""}
                            onChange={(event) =>
                              updatePage(index, "endPage", event.target.value)
                            }
                            disabled={isPending}
                          />
                        </div>
                      </div>
                    )}
                  </div>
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
                    disabled={isPending}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
          <Button
            type="button"
            variant="ghost"
            onClick={() =>
              setItems((current) => [
                ...current,
                {
                  id: crypto.randomUUID(),
                  title: `Topic ${current.length + 1}`,
                  startPage: null,
                  endPage: null,
                  selected: true,
                },
              ])
            }
            disabled={isPending || items.length >= 100}
          >
            <Plus />
            Add section
          </Button>
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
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
              disabled={isPending || items.length === 0 || selectedCount === 0}
              onClick={() => save(true)}
            >
              <Check />
              {isPending ? "Saving..." : "Confirm selected sections"}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
