"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Cookie } from "lucide-react";
import { Button } from "@/shared/ui/button";

const COOKIE_CONSENT_KEY = "medquiz-cookie-consent";

type Consent = "essential" | "all";

export function CookieBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    setVisible(localStorage.getItem(COOKIE_CONSENT_KEY) === null);
  }, []);

  function saveConsent(consent: Consent) {
    localStorage.setItem(COOKIE_CONSENT_KEY, consent);
    setVisible(false);
  }

  if (!visible) return null;

  return (
    <aside
      role="dialog"
      aria-labelledby="cookie-banner-title"
      aria-describedby="cookie-banner-description"
      className="fixed inset-x-3 bottom-3 z-[70] mx-auto max-w-3xl rounded-xl border bg-card p-4 shadow-xl sm:inset-x-6 sm:bottom-6 sm:p-5"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Cookie aria-hidden="true" className="h-5 w-5" />
          </span>
          <div>
            <h2
              id="cookie-banner-title"
              className="font-heading text-lg font-semibold"
            >
              Cookies and your privacy
            </h2>
            <p
              id="cookie-banner-description"
              className="mt-1 text-sm leading-5 text-muted-foreground"
            >
              We use essential cookies for sign-in and security. Optional
              analytics cookies help improve MedQuiz AI.{" "}
              <Link
                href="/privacy"
                className="font-medium text-primary underline-offset-4 hover:underline"
              >
                Privacy notice
              </Link>
            </p>
          </div>
        </div>
        <div className="flex shrink-0 flex-col gap-2 xs:flex-row">
          <Button
            type="button"
            variant="outline"
            onClick={() => saveConsent("essential")}
          >
            Essential only
          </Button>
          <Button type="button" onClick={() => saveConsent("all")}>
            Accept all
          </Button>
        </div>
      </div>
    </aside>
  );
}
