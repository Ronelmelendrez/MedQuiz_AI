"use client";

import { LogOut } from "lucide-react";

import { Button } from "@/shared/ui/button";
import { signOutAction } from "../actions/signOut";

export function SignOutButton() {
  return (
    <form action={signOutAction}>
      <Button
        type="submit"
        variant="ghost"
        size="sm"
        aria-label="Sign out"
        className="gap-1.5 text-muted-foreground hover:text-foreground"
      >
        <LogOut />
        <span className="hidden sm:inline">Sign out</span>
      </Button>
    </form>
  );
}
