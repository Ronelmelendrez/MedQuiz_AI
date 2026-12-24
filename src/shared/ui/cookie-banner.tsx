"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Info, X } from "lucide-react";
import { Button } from "@/shared/ui/button";

const COOKIE_CONSENT_KEY = "medquiz-cookie-consent";

type Consent = "essential" | "all";

export function CookieBanner() {
  const [visible, setVisible] = useState(false);
  const [manageOpen, setManageOpen] = useState(false);
  const [analyticsEnabled, setAnalyticsEnabled] = useState(false);
  const [preferencesChanged, setPreferencesChanged] = useState(false);
  const preferencesDialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    setVisible(localStorage.getItem(COOKIE_CONSENT_KEY) === null);
  }, []);

  useEffect(() => {
    const dialog = preferencesDialog.current;
    if (manageOpen && dialog && !dialog.open) {
      dialog.showModal();
    }
  }, [manageOpen]);

  function saveConsent(consent: Consent) {
    localStorage.setItem(COOKIE_CONSENT_KEY, consent);
    preferencesDialog.current?.close();
    setVisible(false);
    setManageOpen(false);
  }

  function closePreferences() {
    preferencesDialog.current?.close();
    setManageOpen(false);
  }

  function resetPreferences() {
    setAnalyticsEnabled(false);
    setPreferencesChanged(true);
  }

  if (!visible) return null;

  return (
    <aside
      role="region"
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
            onClick={() => {
              setPreferencesChanged(false);
              setManageOpen(true);
            }}
          >
            Manage cookies
          </Button>
        </div>
      </div>

      {manageOpen && (
        <dialog
          ref={preferencesDialog}
          id="cookie-preferences"
          aria-labelledby="cookie-preferences-title"
          onClose={() => setManageOpen(false)}
          onClick={(event) => {
            if (event.target === event.currentTarget) closePreferences();
          }}
          className="fixed inset-0 m-auto max-h-[min(85dvh,42rem)] w-[calc(100%-2rem)] max-w-2xl overflow-hidden rounded-xl border border-border bg-card p-0 text-card-foreground shadow-2xl backdrop:bg-black/60"
        >
          <div className="flex h-full max-h-[min(85dvh,42rem)] flex-col p-5 sm:p-7">
            <header className="flex shrink-0 items-center justify-between gap-4">
              <h2
                id="cookie-preferences-title"
                className="text-lg font-semibold"
              >
                Manage cookie preferences
              </h2>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Close cookie preferences"
                onClick={closePreferences}
              >
                <X />
              </Button>
            </header>

            <div className="mt-2 flex-1 space-y-6 overflow-y-auto pr-2 text-sm leading-5 text-muted-foreground">
              <p>
                MedQuiz AI uses cookies to keep your account secure and remember
                your preferences. Optional analytics cookies help us understand
                how the app is used so we can improve it. Read more in our{" "}
                <Link
                  href="/privacy"
                  className="font-medium text-primary underline-offset-4 hover:underline"
                  onClick={closePreferences}
                >
                  Privacy notice
                </Link>
                .
              </p>

              <section aria-labelledby="required-cookies-title">
                <div className="flex items-center justify-between gap-4">
                  <h3
                    id="required-cookies-title"
                    className="font-semibold text-card-foreground"
                  >
                    Required
                  </h3>
                  <span className="shrink-0 text-xs font-medium text-muted-foreground">
                    Always active
                  </span>
                </div>
                <p className="mt-1">
                  Required cookies support sign-in, session security, and
                  essential app functions. They cannot be turned off.
                </p>
              </section>

              <section aria-labelledby="analytics-cookies-title">
                <div className="flex items-center justify-between gap-4">
                  <h3
                    id="analytics-cookies-title"
                    className="font-semibold text-card-foreground"
                  >
                    Analytics
                  </h3>
                  <label className="inline-flex shrink-0 items-center gap-2 font-medium text-card-foreground">
                    <span className="sr-only">Allow analytics cookies</span>
                    <input
                      type="checkbox"
                      checked={analyticsEnabled}
                      onChange={(event) => {
                        setAnalyticsEnabled(event.currentTarget.checked);
                        setPreferencesChanged(true);
                      }}
                      className="h-4 w-4 accent-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                    />
                    Allow
                  </label>
                </div>
                <p className="mt-1">
                  If enabled, analytics cookies help us understand which parts
                  of MedQuiz AI are useful and where we can improve. They are
                  optional and do not affect your ability to use the app.
                </p>
              </section>
            </div>

            <footer className="mt-5 grid shrink-0 grid-cols-1 gap-2 border-t pt-4 sm:grid-cols-2">
              <Button
                type="button"
                variant="outline"
                onClick={resetPreferences}
              >
                Reset all
              </Button>
              <Button
                type="button"
                disabled={!preferencesChanged}
                onClick={() =>
                  saveConsent(analyticsEnabled ? "all" : "essential")
                }
              >
                Save changes
              </Button>
            </footer>
          </div>
        </dialog>
      )}
    </aside>
  );
}
