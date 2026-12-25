import { getSafeNextPath } from "@/features/auth/lib/auth-redirect";
import { createClient } from "@/server/supabase/server";
import { type EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";

function redirectWithError(request: NextRequest, message: string) {
  const url = new URL("/auth/error", request.url);
  url.searchParams.set("error", message);
  return NextResponse.redirect(url);
}

function redirectToNext(request: NextRequest, next: string) {
  return NextResponse.redirect(new URL(next, request.url));
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const next = getSafeNextPath(searchParams.get("next"));

  const providerError =
    searchParams.get("error_description") ?? searchParams.get("error");
  if (providerError) {
    return redirectWithError(request, providerError);
  }

  if (!code && !(tokenHash && type)) {
    return redirectWithError(
      request,
      "The sign-in link is missing or invalid. Please try again.",
    );
  }

  try {
    const supabase = await createClient();

    if (code) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (error) return redirectWithError(request, error.message);
      return redirectToNext(request, next);
    }

    if (tokenHash && type) {
      const { error } = await supabase.auth.verifyOtp({
        type,
        token_hash: tokenHash,
      });
      if (error) return redirectWithError(request, error.message);
      return redirectToNext(request, next);
    }
  } catch (error: unknown) {
    return redirectWithError(
      request,
      error instanceof Error
        ? error.message
        : "We could not complete sign in. Please try again.",
    );
  }

  return redirectWithError(request, "We could not complete sign in.");
}
