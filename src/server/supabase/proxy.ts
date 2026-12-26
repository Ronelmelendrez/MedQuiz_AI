import {
  DEFAULT_AUTH_REDIRECT,
  getSafeNextPath,
} from "@/features/auth/lib/auth-redirect";
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getPublicEnv, hasEnvVars } from "@/shared/config/env";
import { authCookieOptions } from "@/shared/lib/supabase/auth-cookie-options";
import { isRetryableAuthError } from "@/features/auth/lib/session-security";

function copySupabaseCookies(source: NextResponse, destination: NextResponse) {
  source.cookies.getAll().forEach((cookie) => destination.cookies.set(cookie));
  return destination;
}

function redirectWithSupabaseCookies(source: NextResponse, url: URL) {
  return copySupabaseCookies(source, NextResponse.redirect(url));
}

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  // If the env vars are not set, skip proxy check. You can remove this
  // once you setup the project.
  if (!hasEnvVars) {
    return supabaseResponse;
  }

  const env = getPublicEnv();

  // With Fluid compute, don't put this client in a global environment
  // variable. Always create a new one on each request.
  const supabase = createServerClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          supabaseResponse = NextResponse.next({
            request,
          });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          );
        },
      },
      cookieOptions: authCookieOptions,
    },
  );

  // Do not run code between createServerClient and
  // supabase.auth.getClaims(). A simple mistake could make it very hard to debug
  // issues with users being randomly logged out.

  // IMPORTANT: If you remove getClaims() and you use server-side rendering
  // with the Supabase client, your users may be randomly logged out.
  const { data, error } = await supabase.auth.getClaims();
  if (isRetryableAuthError(error)) {
    const url = request.nextUrl.clone();
    url.pathname = "/auth/session-unavailable";
    url.search = "";
    const response = copySupabaseCookies(
      supabaseResponse,
      NextResponse.rewrite(url),
    );
    response.headers.set("Retry-After", "5");
    return response;
  }

  const user = data?.claims;

  const pathname = request.nextUrl.pathname;
  const nextParam = request.nextUrl.searchParams.get("next");
  const safeNext = getSafeNextPath(nextParam, DEFAULT_AUTH_REDIRECT);

  // Signed-in users should not see the login or sign-up pages.
  if (user && (pathname === "/auth/login" || pathname === "/auth/sign-up")) {
    const url = request.nextUrl.clone();
    const destination = new URL(safeNext, request.url);
    url.pathname = destination.pathname;
    url.search = destination.search;
    return redirectWithSupabaseCookies(supabaseResponse, url);
  }

  if (request.nextUrl.pathname === "/" && user) {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    url.search = "";
    return redirectWithSupabaseCookies(supabaseResponse, url);
  }

  if (pathname !== "/" && !user && !pathname.startsWith("/auth")) {
    // no user, redirect to login while preserving where they wanted to go
    const url = request.nextUrl.clone();
    url.pathname = "/auth/login";
    url.search = "";
    const requested = `${pathname}${request.nextUrl.search}`;
    const safeRequested = getSafeNextPath(requested, "");
    if (safeRequested) {
      url.searchParams.set("next", safeRequested);
    }
    return redirectWithSupabaseCookies(supabaseResponse, url);
  }

  // IMPORTANT: You *must* return the supabaseResponse object as it is.
  // If you're creating a new response object with NextResponse.next() make sure to:
  // 1. Pass the request in it, like so:
  //    const myNewResponse = NextResponse.next({ request })
  // 2. Copy over the cookies, like so:
  //    myNewResponse.cookies.setAll(supabaseResponse.cookies.getAll())
  // 3. Change the myNewResponse object to fit your needs, but avoid changing
  //    the cookies!
  // 4. Finally:
  //    return myNewResponse
  // If this is not done, you may be causing the browser and server to go out
  // of sync and terminate the user's session prematurely!

  return supabaseResponse;
}
