"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Info } from "lucide-react";
import { Button } from "@/shared/ui/button";

const COOKIE_CONSENT_KEY = "medquiz-cookie-consent";

type Consent = "essential" | "all";

export function CookieBanner() {
  const [visible, setVisible] = useState(false);
  const [manageOpen, setManageOpen] = useState(false);
  const [analyticsEnabled, setAnalyticsEnabled] = useState(false);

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
      className="fixed inset-x-0 bottom-0 z-[70] max-h-[90dvh] overflow-y-auto border-t bg-card text-card-foreground shadow-2xl"
    >
      <div className="mx-auto flex max-w-7xl flex-col gap-5 px-4 py-5 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
        <div className="flex min-w-0 items-start gap-3">
          <Info
            aria-hidden="true"
            className="mt-0.5 h-5 w-5 shrink-0 text-primary"
          />
          <div className="max-w-3xl">
            <h2 id="cookie-banner-title" className="text-sm font-semibold">
              Cookies and your privacy
            </h2>
            <p
              id="cookie-banner-description"
              className="mt-1 text-sm leading-5 text-muted-foreground"
            >
              We use essential cookies for sign-in and security. With your
              permission, optional analytics cookies help us improve MedQuiz AI.
              You can change your choice at any time.{" "}
              <Link
                href="/privacy"
                className="font-medium text-primary underline-offset-4 hover:underline"
              >
                Privacy notice
              </Link>
              .
            </p>
          </div>
        </div>

        <div className="flex shrink-0 flex-col gap-2 sm:flex-row lg:min-w-[28rem] lg:justify-end">
          <Button
            type="button"
            className="sm:min-w-28"
            onClick={() => saveConsent("all")}
          >
            Accept
          </Button>
          <Button
            type="button"
            variant="outline"
            className="sm:min-w-28"
            onClick={() => saveConsent("essential")}
          >
            Reject
          </Button>
          <Button
            type="button"
            variant="outline"
            aria-expanded={manageOpen}
            aria-controls="cookie-preferences"
            className="sm:min-w-36"
            onClick={() => setManageOpen((open) => !open)}
          >
            Manage cookies
          </Button>
        </div>

        {manageOpen && (
          <section
            id="cookie-preferences"
            aria-label="Cookie preferences"
            className="basis-full border-t pt-4"
          >
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-sm font-semibold">Optional analytics</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Allow analytics cookies to help improve MedQuiz AI. Essential
                  cookies for sign-in and security are always active.
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                <label
                  htmlFor="analytics-cookies"
                  className="text-sm font-medium"
                >
                  Allow analytics
                </label>
                <input
                  id="analytics-cookies"
                  type="checkbox"
                  checked={analyticsEnabled}
                  onChange={(event) =>
                    setAnalyticsEnabled(event.currentTarget.checked)
                  }
                  className="h-4 w-4 accent-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                />
                <Button
                  type="button"
                  size="sm"
                  onClick={() =>
                    saveConsent(analyticsEnabled ? "all" : "essential")
                  }
                >
                  Save preferences
                </Button>
              </div>
            </div>
          </section>
        )}
      </div>
    </aside>
  );
}
