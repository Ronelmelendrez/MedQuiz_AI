import { createBrowserClient } from "@supabase/ssr";
import { getPublicEnv } from "@/shared/config/env";
import { authCookieOptions } from "./auth-cookie-options";

export function createClient() {
  const env = getPublicEnv();
  return createBrowserClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      auth: { autoRefreshToken: true, persistSession: true },
      cookieOptions: authCookieOptions,
    },
  );
}
