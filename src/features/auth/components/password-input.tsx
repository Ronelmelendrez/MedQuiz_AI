"use client";

import { Input } from "@/shared/ui/input";
import { cn } from "@/shared/lib/utils";
import { Eye, EyeOff, LockKeyhole } from "lucide-react";
import { forwardRef, useId, useState } from "react";

type PasswordInputProps = Omit<React.ComponentProps<"input">, "type"> & {
  iconClassName?: string;
};

export const PasswordInput = forwardRef<HTMLInputElement, PasswordInputProps>(
  function PasswordInput({ className, iconClassName, id, ...props }, ref) {
    const generatedId = useId();
    const inputId = id ?? generatedId;
    const [visible, setVisible] = useState(false);

    return (
      <div className="relative">
        <LockKeyhole
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground",
            iconClassName,
          )}
        />
        <Input
          ref={ref}
          id={inputId}
          type={visible ? "text" : "password"}
          className={cn("h-11 bg-background pl-10 pr-11", className)}
          {...props}
        />
        <button
          type="button"
          onClick={() => setVisible((current) => !current)}
          aria-label={visible ? "Hide characters" : "Show characters"}
          aria-pressed={visible}
          aria-controls={inputId}
          className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {visible ? (
            <EyeOff aria-hidden="true" className="h-4 w-4" />
          ) : (
            <Eye aria-hidden="true" className="h-4 w-4" />
          )}
        </button>
      </div>
    );
  },
);
