"use client";

import { createClient } from "@/shared/lib/supabase/client";
import { Button } from "@/shared/ui/button";
import { getAuthCallbackPath, getSafeNextPath } from "../lib/auth-redirect";
import { getAuthErrorMessage } from "../lib/auth-errors";
import { useRouter } from "next/navigation";
import { useState } from "react";

function GoogleMark() {
  return (
    <svg
      aria-hidden="true"
      className="h-4 w-4"
      viewBox="0 0 48 48"
      focusable="false"
    >
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.73 7.18l7.73 6c4.51-4.18 7.04-10.34 7.04-17.65z"
      />
      <path
        fill="#34A853"
        d="M10.53 28.59A14.4 14.4 0 0 1 9.75 24c0-1.6.27-3.14.76-4.59l-7.98-6.19A23.9 23.9 0 0 0 0 24c0 3.88.93 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#FBBC05"
        d="M24 48c6.48 0 11.93-2.13 15.91-5.8l-7.73-6c-2.14 1.44-4.88 2.3-8.18 2.3-6.27 0-11.58-4.23-13.47-9.91l-7.97 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

export function GoogleOAuthButton({
  next,
  label = "Continue with Google",
  disabled = false,
  onError,
}: {
  next?: string | null;
  label?: string;
  disabled?: boolean;
  onError?: (message: string) => void;
}) {
  const [isRedirecting, setIsRedirecting] = useState(false);
  const router = useRouter();

  const handleGoogleLogin = async () => {
    if (isRedirecting) return;
    setIsRedirecting(true);
    onError?.("");

    try {
      const supabase = createClient();
      const safeNext = getSafeNextPath(next);
      const redirectTo = `${window.location.origin}${getAuthCallbackPath(safeNext)}`;
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo,
          queryParams: { prompt: "select_account" },
        },
      });
      if (error) throw error;
      // On success the browser is redirected to Google. If it is not, the
      // button resets so the user can try again.
      setIsRedirecting(false);
    } catch (error: unknown) {
      onError?.(getAuthErrorMessage(error));
      setIsRedirecting(false);
      router.refresh();
    }
  };

  return (
    <Button
      type="button"
      variant="outline"
      className="h-11 w-full bg-background"
      disabled={disabled || isRedirecting}
      onClick={handleGoogleLogin}
      aria-busy={isRedirecting || undefined}
    >
      {isRedirecting ? (
        <span
          aria-hidden="true"
          className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
        />
      ) : (
        <GoogleMark />
      )}
      {isRedirecting ? "Redirecting to Google..." : label}
    </Button>
  );
}
