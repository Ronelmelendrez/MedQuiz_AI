import type { Metadata } from "next";
import { Inter, JetBrains_Mono, Newsreader } from "next/font/google";
import Link from "next/link";
import { ArrowLeft, House } from "lucide-react";
import { ThemeProvider } from "next-themes";
import { BrandMark } from "@/shared/ui/brand";
import { Button } from "@/shared/ui/button";
import { Card, CardContent } from "@/shared/ui/card";
import { AmbientBackground } from "@/shared/ui/ambient-background";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  display: "swap",
  subsets: ["latin"],
});

const newsreader = Newsreader({
  variable: "--font-newsreader",
  display: "swap",
  subsets: ["latin"],
});

const jetBrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  display: "swap",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Page not found | MedQuiz AI",
  description: "The page you requested could not be found.",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icon.svg", type: "image/svg+xml" },
    ],
  },
};

export default function GlobalNotFound() {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${inter.variable} ${newsreader.variable} ${jetBrainsMono.variable} font-sans antialiased`}
      >
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          disableTransitionOnChange
        >
          <a
            href="#main-content"
            className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-background focus:px-4 focus:py-2 focus:text-foreground"
          >
            Skip to main content
          </a>
          <main
            id="main-content"
            className="relative isolate flex min-h-screen items-center justify-center overflow-hidden bg-background px-4 py-12"
          >
            <AmbientBackground className="absolute inset-0 -z-10" />
            <section className="w-full max-w-xl">
              <Card className="overflow-hidden shadow-xl">
                <CardContent className="p-8 pt-8 text-center sm:p-10 sm:pt-10">
                  <Link
                    href="/"
                    aria-label="MedQuiz AI home"
                    className="mx-auto inline-flex rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <BrandMark />
                  </Link>
                  <p className="mt-6 text-sm font-semibold uppercase tracking-[0.22em] text-primary">
                    Error 404
                  </p>
                  <h1 className="mt-3 font-heading text-4xl tracking-tight sm:text-5xl">
                    Page not found
                  </h1>
                  <p className="mx-auto mt-4 max-w-md text-sm leading-6 text-muted-foreground sm:text-base">
                    This page does not exist or may have moved. Return to MedQuiz
                    AI to continue your study session.
                  </p>
                  <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
                    <Button asChild size="lg">
                      <Link href="/">
                        <House />
                        Go to home
                      </Link>
                    </Button>
                    <Button asChild size="lg" variant="outline">
                      <Link href="/dashboard">
                        <ArrowLeft />
                        Go to dashboard
                      </Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>
              <p className="mt-5 text-center text-xs text-muted-foreground">
                MedQuiz AI · Independent AI study practice
              </p>
            </section>
          </main>
        </ThemeProvider>
      </body>
    </html>
  );
}
