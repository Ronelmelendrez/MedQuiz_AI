"use client";

import { useEffect, useId, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AlertTriangle, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { deleteSubjectAction } from "../actions/deleteSubject";
import { renameSubjectAction } from "../actions/renameSubject";
import type { SubjectWorkspaceSummary } from "../queries/getSubjectWorkspace";
import { Button } from "@/shared/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/ui/dropdown-menu";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";
import { notify } from "@/shared/ui/toast";

type DialogMode = "rename" | "delete" | null;

export function SubjectManagementMenu({
  subject,
}: {
  subject: SubjectWorkspaceSummary;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const id = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const [dialogMode, setDialogMode] = useState<DialogMode>(null);
  const [name, setName] = useState(subject.name);
  const [renameError, setRenameError] = useState<string | null>(null);
  const [emptyTopicCount, setEmptyTopicCount] = useState(0);
  const [isPending, setIsPending] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    let focusFrame = 0;
    if (dialogMode && !dialog.open) {
      dialog.showModal();
      if (dialogMode === "rename") {
        focusFrame = window.requestAnimationFrame(() =>
          nameInputRef.current?.focus(),
        );
      }
    } else if (!dialogMode && dialog.open) {
      dialog.close();
    }

    return () => {
      if (focusFrame) window.cancelAnimationFrame(focusFrame);
    };
  }, [dialogMode]);

  if (subject.isSystem) return null;

  function closeDialog() {
    dialogRef.current?.close();
    setDialogMode(null);
  }

  async function renameSubject(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isPending) return;

    setIsPending(true);
    setRenameError(null);
    try {
      const result = await renameSubjectAction({
        subjectId: subject.id,
        name,
      });
      if (!result.ok) {
        if (
          result.error.code === "VALIDATION" ||
          result.error.code === "SUBJECT_NAME_EXISTS"
        ) {
          setRenameError(result.error.message);
        } else {
          notify.error(result.error);
        }
        return;
      }

      closeDialog();
      notify.success("Subject renamed.");
      router.refresh();
    } catch {
      setRenameError("Could not rename the subject. Please try again.");
    } finally {
      setIsPending(false);
    }
  }

  async function deleteSubject(confirmed: boolean) {
    if (isPending) return;

    setIsPending(true);
    try {
      const result = await deleteSubjectAction({
        subjectId: subject.id,
        confirmed,
      });
      if (!result.ok) {
        if (result.error.code === "SUBJECT_CONFIRMATION_REQUIRED") {
          setEmptyTopicCount(result.error.count ?? 0);
          setDialogMode("delete");
          return;
        }
        if (result.error.code === "SUBJECT_HAS_MATERIALS") {
          const count = result.error.count ?? 1;
          notify.error(
            `Can't delete ${subject.name} because it has ${count} ${
              count === 1 ? "material" : "materials"
            }. Move or delete them first.`,
            {
              action: {
                label: "View materials",
                onClick: () => router.push(`/subjects/${subject.slug}/topics`),
              },
            },
          );
          return;
        }
        if (result.error.code === "SUBJECT_HAS_HISTORY") {
          notify.error(
            `Can't delete ${subject.name} because it has quiz history.`,
          );
          return;
        }
        notify.error(result.error);
        return;
      }

      closeDialog();
      notify.success("Subject deleted.");
      if (
        pathname === `/subjects/${subject.slug}` ||
        pathname.startsWith(`/subjects/${subject.slug}/`)
      ) {
        router.replace("/subjects");
      } else {
        router.refresh();
      }
    } catch {
      notify.error("Could not delete the subject. Please try again.");
    } finally {
      setIsPending(false);
    }
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Manage ${subject.name}`}
          >
            <MoreHorizontal aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem
            onSelect={() => {
              setName(subject.name);
              setRenameError(null);
              setDialogMode("rename");
            }}
          >
            <Pencil aria-hidden="true" />
            Rename
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            className="text-destructive focus:text-destructive"
            onSelect={() => void deleteSubject(false)}
          >
            <Trash2 aria-hidden="true" />
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <dialog
        ref={dialogRef}
        aria-labelledby={`${id}-title`}
        aria-describedby={
          dialogMode === "rename"
            ? `${id}-rename-description`
            : dialogMode === "delete"
              ? `${id}-delete-description`
              : undefined
        }
        aria-busy={isPending}
        onClose={() => setDialogMode(null)}
        onClick={(event) => {
          if (event.target === event.currentTarget) closeDialog();
        }}
        className="fixed inset-x-0 bottom-0 m-0 max-h-[85dvh] w-full max-w-none overflow-y-auto rounded-t-2xl border bg-card p-0 text-left text-card-foreground shadow-2xl backdrop:bg-black/50 sm:inset-0 sm:m-auto sm:w-[calc(100%-2rem)] sm:max-w-md sm:rounded-xl"
      >
        {dialogMode === "rename" ? (
          <form onSubmit={renameSubject} className="space-y-5 p-5 sm:p-6">
            <div className="space-y-1">
              <h2
                id={`${id}-title`}
                className="font-heading text-xl font-semibold"
              >
                Rename subject
              </h2>
              <p
                id={`${id}-rename-description`}
                className="text-sm text-muted-foreground"
              >
                Update the name for {subject.name}. Existing links will keep
                working.
              </p>
            </div>
            <div className="grid gap-2">
              <Label htmlFor={`${id}-name`}>Subject name</Label>
              <Input
                ref={nameInputRef}
                id={`${id}-name`}
                value={name}
                onChange={(event) => {
                  setName(event.target.value);
                  setRenameError(null);
                }}
                maxLength={60}
                aria-invalid={renameError ? true : undefined}
                aria-describedby={renameError ? `${id}-error` : undefined}
                disabled={isPending}
              />
              {renameError && (
                <p
                  id={`${id}-error`}
                  role="alert"
                  className="text-sm text-destructive"
                >
                  {renameError}
                </p>
              )}
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={closeDialog}
                disabled={isPending}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? "Saving..." : "Save changes"}
              </Button>
            </div>
          </form>
        ) : dialogMode === "delete" ? (
          <>
            <div className="flex items-start gap-4 p-5 sm:p-6">
              <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-destructive/10 text-destructive">
                <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1 space-y-2">
                <h2
                  id={`${id}-title`}
                  className="break-words font-heading text-lg font-semibold leading-6"
                >
                  Delete {subject.name}?
                </h2>
                <div
                  id={`${id}-delete-description`}
                  className="space-y-2 text-sm leading-6 text-muted-foreground"
                >
                  <p>
                    {emptyTopicCount > 0
                      ? `This subject has ${emptyTopicCount} empty ${
                          emptyTopicCount === 1 ? "topic" : "topics"
                        }, which will also be removed.`
                      : "This empty subject will be deleted."}
                  </p>
                  <p className="font-medium text-foreground">
                    This can’t be undone.
                  </p>
                </div>
              </div>
            </div>
            <div className="flex flex-col gap-2 border-t bg-muted/20 p-4 sm:flex-row sm:justify-end sm:gap-3 sm:px-6">
              <Button
                type="button"
                variant="outline"
                className="w-full sm:w-auto"
                onClick={closeDialog}
                disabled={isPending}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                className="w-full sm:w-auto"
                onClick={() => void deleteSubject(true)}
                disabled={isPending}
              >
                {isPending ? "Deleting..." : "Delete subject"}
              </Button>
            </div>
          </>
        ) : null}
      </dialog>
    </>
  );
}
