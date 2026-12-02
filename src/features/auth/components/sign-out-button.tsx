"use client";

import { LogOut } from "lucide-react";

import { Button } from "@/shared/ui/button";
import { signOutAction } from "../actions/signOut";

export function SignOutButton({ className }: { className?: string }) {
  return (
    <form action={signOutAction} className={className}>
      <Button
        type="submit"
        variant="ghost"
        className="w-full justify-start gap-2 px-3 text-muted-foreground hover:text-foreground"
      >
        <LogOut />
        Sign out
      </Button>
    </form>
  );
}
