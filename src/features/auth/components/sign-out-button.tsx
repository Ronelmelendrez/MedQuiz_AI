"use client";

import { LogOut } from "lucide-react";
import { useActionState, useEffect, useState } from "react";
import { createPortal, useFormStatus } from "react-dom";

import { Button } from "@/shared/ui/button";
import { cn } from "@/shared/lib/utils";
import { OrbitLoader } from "@/shared/ui/orbit-loader";
import { signOutAction } from "../actions/signOut";

function SignOutSubmitButton({ collapsed }: { collapsed: boolean }) {
  const { pending } = useFormStatus();
  const label = pending ? "Signing out..." : "Sign out";

  return (
    <Button
      type="submit"
      variant="ghost"
      disabled={pending}
      aria-busy={pending}
      aria-label={collapsed ? label : undefined}
      title={collapsed ? label : undefined}
      className={cn(
        "w-full gap-2 text-muted-foreground hover:text-foreground",
        collapsed ? "justify-center px-0" : "justify-start px-3",
      )}
    >
      <LogOut />
      {!collapsed && label}
    </Button>
  );
}

function SignOutLoadingOverlay() {
  const { pending } = useFormStatus();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!pending || !mounted) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-background/30 backdrop-blur-[1px]"
      aria-busy="true"
    >
      <div className="rounded-2xl border bg-background/95 px-8 py-6 shadow-xl">
        <OrbitLoader size={88} label="Signing out" />
      </div>
    </div>,
    document.body,
  );
}

export function SignOutButton({
  className,
  collapsed = false,
}: {
  className?: string;
  collapsed?: boolean;
}) {
  const [state, formAction] = useActionState(signOutAction, { error: null });

  return (
    <form action={formAction} className={className}>
      <SignOutSubmitButton collapsed={collapsed} />
      <SignOutLoadingOverlay />
      {state.error && (
        <p className="px-3 text-xs text-destructive" role="alert">
          {state.error}
        </p>
      )}
    </form>
  );
}
