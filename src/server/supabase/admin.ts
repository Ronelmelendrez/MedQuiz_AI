import "server-only";

import { createClient } from "@supabase/supabase-js";
import { getPublicEnv } from "@/shared/config/env";

export function hasSupabaseServiceRoleKey() {
  return Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);
}

export function createAdminClient() {
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceRoleKey) {
    throw new Error(
      "Account deletion is not configured. Set SUPABASE_SERVICE_ROLE_KEY on the server.",
    );
  }

  const env = getPublicEnv();
  return createClient(env.NEXT_PUBLIC_SUPABASE_URL, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
