"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/server/supabase/server";
import { log } from "@/shared/lib/logger";

export type SignOutState = { error: string | null };

export async function signOutAction(
  _previousState: SignOutState,
  _formData: FormData,
): Promise<SignOutState> {
  void _previousState;
  void _formData;

  const supabase = await createClient();
  const { error } = await supabase.auth.signOut({ scope: "local" });
  if (error) {
    log("error", "auth.sign-out-failed", { code: error.code ?? "UNKNOWN" });
    return { error: "Could not sign out. Please try again." };
  }

  redirect("/");
}
