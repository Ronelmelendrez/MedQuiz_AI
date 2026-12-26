import { createElement } from "react";
import { toast } from "sonner";
import { AlertTriangle, Check, Info, X } from "lucide-react";
import type { AppError } from "@/shared/lib/result";

type ToastType = "success" | "warning" | "error" | "info";

export type ToastAction = {
  label: string;
  onClick: () => void | Promise<void>;
};

export const toastClassName =
  "!box-border !flex !w-fit !max-w-[min(24rem,calc(100vw-2rem))] !items-center !rounded-xl !border !border-border !bg-card !p-2.5 !text-card-foreground !shadow-[0_8px_24px_rgba(0,0,0,0.12)]";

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

const toastFallbacks: Record<ToastType, string> = {
  success: "Saved successfully.",
  warning: "Please review this warning.",
  error: "Something went wrong. Please try again.",
  info: "Here is an update.",
};

const toastIcons = {
  success: Check,
  warning: AlertTriangle,
  error: X,
  info: Info,
};

const toastIconClasses: Record<ToastType, string> = {
  success: "text-correct",
  warning: "text-flag",
  error: "text-destructive",
  info: "text-primary",
};

function getErrorMessage(error: AppError | string) {
  if (typeof error === "string") {
    return error.trim() || errorFallbacks.INTERNAL;
  }
  return error.message.trim() || errorFallbacks[error.code];
}

function showToast(
  message: string,
  type: ToastType,
  options: { action?: ToastAction; duration?: number } = {},
) {
  const action = options.action;
  const visibleMessage = message.trim() || toastFallbacks[type];
  const Icon = toastIcons[type];
  const isError = type === "error";

  toast.custom(
    (id) =>
      createElement(
        "div",
        { className: "flex w-fit min-w-0 max-w-full items-center gap-2.5" },
        createElement(Icon, {
          "aria-hidden": true,
          className: `h-[18px] w-[18px] shrink-0 ${toastIconClasses[type]}`,
        }),
        createElement(
          "p",
          {
            role: isError ? "alert" : "status",
            "aria-live": isError ? "assertive" : "polite",
            className: "min-w-0 flex-[0_1_auto] break-words text-sm leading-5",
          },
          visibleMessage,
        ),
        action
          ? createElement(
              "button",
              {
                type: "button",
                className:
                  "min-h-9 shrink-0 rounded-md bg-secondary px-3 py-1.5 text-xs font-medium text-secondary-foreground hover:bg-secondary/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                onClick: () => void runToastAction(id, action),
              },
              action.label,
            )
          : null,
        createElement(
          "button",
          {
            type: "button",
            "aria-label": "Dismiss",
            className:
              "inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-transparent text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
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
  warning(
    message: string,
    options: { action?: ToastAction; duration?: number } = {},
  ) {
    showToast(message, "warning", {
      ...options,
      duration: options.duration ?? 4000,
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
  info(
    message: string,
    options: { action?: ToastAction; duration?: number } = {},
  ) {
    showToast(message, "info", {
      ...options,
      duration: options.duration ?? 4000,
    });
  },
  undoable(message: string, onUndo: () => void) {
    showToast(message, "success", {
      action: { label: "Undo", onClick: onUndo },
      duration: Number.POSITIVE_INFINITY,
    });
  },
};
