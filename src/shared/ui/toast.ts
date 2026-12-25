import { createElement } from "react";
import { toast } from "sonner";
import { AlertTriangle, Check, X } from "lucide-react";
import type { AppError } from "@/shared/lib/result";

export type ToastAction = {
  label: string;
  onClick: () => void | Promise<void>;
};

export const toastClassName =
  "!flex !w-[min(24rem,calc(100vw-2rem))] !items-center !gap-3 !rounded-[10px] !border !border-border !bg-card !p-3 !text-card-foreground !shadow-[0_4px_12px_rgba(0,0,0,0.08)]";

const errorFallbacks: Record<AppError["code"], string> = {
  VALIDATION: "Please check your information and try again.",
  UNAUTHENTICATED: "Your session has expired. Please sign in again.",
  FORBIDDEN: "You do not have permission to do that.",
  NOT_FOUND: "The requested item could not be found.",
  SUBJECT_NAME_EXISTS: "A subject with that name already exists.",
  SUBJECT_HAS_MATERIALS: "Remove this subject's materials before deleting it.",
  SUBJECT_HAS_HISTORY: "This subject has quiz history and cannot be deleted.",
  SUBJECT_PROTECTED: "Predefined subjects cannot be changed.",
  SUBJECT_CONFIRMATION_REQUIRED: "Confirm this subject deletion to continue.",
  INTERNAL: "Something went wrong. Please try again.",
};

function getErrorMessage(error: AppError | string) {
  if (typeof error === "string") {
    return error.trim() || errorFallbacks.INTERNAL;
  }
  return error.message.trim() || errorFallbacks[error.code];
}

function showToast(
  message: string,
  type: "success" | "error",
  options: { action?: ToastAction; duration?: number } = {},
) {
  const action = options.action;

  toast.custom(
    (id) =>
      createElement(
        "div",
        { className: "flex min-w-0 flex-1 items-center gap-3" },
        createElement(type === "error" ? AlertTriangle : Check, {
          "aria-hidden": true,
          className: `h-4 w-4 shrink-0 ${type === "error" ? "text-destructive" : "text-muted-foreground"}`,
        }),
        createElement(
          "p",
          {
            role: type === "error" ? "alert" : "status",
            "aria-live": type === "error" ? "assertive" : "polite",
            className: "min-w-0 flex-1 text-sm",
          },
          message,
        ),
        action
          ? createElement(
              "button",
              {
                type: "button",
                className:
                  "rounded-md bg-secondary px-2 py-1 text-xs font-medium text-secondary-foreground hover:bg-secondary/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                onClick: () => void runToastAction(id, action),
              },
              action.label,
            )
          : null,
        createElement(
          "button",
          {
            type: "button",
            "aria-label": "Dismiss notification",
            className:
              "shrink-0 rounded p-1 text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            onClick: () => toast.dismiss(id),
          },
          createElement(X, { "aria-hidden": true, className: "h-4 w-4" }),
        ),
      ),
    {
      className: toastClassName,
      closeButton: false,
      duration: options.duration,
    },
  );
}

async function runToastAction(id: string | number, action: ToastAction) {
  try {
    await action.onClick();
  } catch (error) {
    showToast(
      error instanceof Error ? error.message : "Could not complete the action.",
      "error",
      { duration: Number.POSITIVE_INFINITY },
    );
  } finally {
    toast.dismiss(id);
  }
}

export const notify = {
  success(message: string, action?: ToastAction) {
    showToast(message, "success", {
      action,
      duration: action ? Number.POSITIVE_INFINITY : 4000,
    });
  },
  error(
    error: AppError | string,
    options: { action?: ToastAction; duration?: number } = {},
  ) {
    showToast(getErrorMessage(error), "error", {
      ...options,
      duration: options.duration ?? Number.POSITIVE_INFINITY,
    });
  },
  undoable(message: string, onUndo: () => void) {
    showToast(message, "success", {
      action: { label: "Undo", onClick: onUndo },
      duration: Number.POSITIVE_INFINITY,
    });
  },
};
