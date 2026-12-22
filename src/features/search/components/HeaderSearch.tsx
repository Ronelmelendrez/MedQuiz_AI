"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  FileText,
  History,
  LoaderCircle,
  Search,
  X,
  type LucideIcon,
} from "lucide-react";
import { searchContentAction } from "../actions/searchContent";
import type { HeaderSearchResult } from "../schemas/search";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { cn } from "@/shared/lib/utils";

function SearchResultGroup({
  icon: Icon,
  label,
  items,
  onSelect,
}: {
  icon: LucideIcon;
  label: string;
  items: HeaderSearchResult[];
  onSelect: () => void;
}) {
  if (items.length === 0) return null;

  return (
    <section>
      <h2
        className="px-3 pt-3 pb-1 text-xs font-semibold tracking-[0.14em] text-[var(--ink-soft)] uppercase"
        style={{ fontFamily: "var(--font-rubric), sans-serif" }}
      >
        {label}
      </h2>
      <ul>
        {items.map((item) => (
          <li key={`${item.kind}-${item.id}`}>
            <Link
              href={item.href}
              onClick={onSelect}
              className="flex items-start gap-3 px-3 py-2.5 text-sm transition-colors hover:bg-[var(--paper-deep)] focus-visible:bg-[var(--paper-deep)] focus-visible:outline-none"
            >
              <Icon
                aria-hidden="true"
                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--ink-soft)]"
              />
              <span className="min-w-0">
                <span className="block truncate font-medium">{item.title}</span>
                <span className="mt-0.5 block truncate text-xs text-[var(--ink-soft)]">
                  {item.subtitle}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function HeaderSearch({ className }: { className?: string }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<HeaderSearchResult[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const normalizedQuery = query.trim();
    if (normalizedQuery.length < 2) {
      setResults([]);
      setError(null);
      setIsLoading(false);
      return;
    }

    let active = true;
    setIsLoading(true);
    setError(null);
    const timer = window.setTimeout(async () => {
      try {
        const result = await searchContentAction(normalizedQuery);
        if (!active) return;
        if (result.ok) {
          setResults(result.value);
        } else {
          setResults([]);
          setError(result.error.message);
        }
      } catch {
        if (!active) return;
        setResults([]);
        setError("Search could not be completed. Please try again.");
      } finally {
        if (active) setIsLoading(false);
      }
    }, 300);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [query]);

  useEffect(() => {
    if (isMobileOpen) inputRef.current?.focus();
  }, [isMobileOpen]);

  useEffect(() => {
    function handleOutsidePointerDown(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !containerRef.current?.contains(event.target)
      ) {
        setIsFocused(false);
        setIsMobileOpen(false);
      }
    }

    document.addEventListener("pointerdown", handleOutsidePointerDown);
    return () =>
      document.removeEventListener("pointerdown", handleOutsidePointerDown);
  }, []);

  const normalizedQuery = query.trim();
  const showResults = isFocused && normalizedQuery.length >= 2;
  const materialResults = results.filter((item) => item.kind === "material");
  const quizResults = results.filter((item) => item.kind === "quiz");

  function closeSearch() {
    setIsFocused(false);
    setIsMobileOpen(false);
    setQuery("");
    setResults([]);
    setError(null);
  }

  function clearOrClose() {
    if (query) {
      setQuery("");
      inputRef.current?.focus();
      return;
    }
    setIsFocused(false);
    setIsMobileOpen(false);
  }

  return (
    <div
      ref={containerRef}
      className={cn(
        // Fixed width on md+ so search never squeezes the breadcrumb trail;
        // the breadcrumb (flex-1 min-w-0) absorbs the remaining space.
        "relative flex-none md:w-72 lg:w-80 xl:w-96",
        className,
      )}
    >
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label="Open search"
        aria-expanded={isMobileOpen}
        className="rounded-none md:hidden"
        onClick={() => {
          const nextOpen = !isMobileOpen;
          setIsMobileOpen(nextOpen);
          setIsFocused(nextOpen);
        }}
      >
        <Search aria-hidden="true" />
      </Button>

      <div
        className={cn(
          isMobileOpen ? "fixed inset-x-4 top-20 z-50" : "hidden",
          "md:static md:inset-auto md:z-auto md:block md:w-full",
        )}
      >
        <form
          role="search"
          onSubmit={(event) => event.preventDefault()}
          className="relative"
        >
          <Search
            aria-hidden="true"
            className="absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-[var(--ink-soft)]"
          />
          <Input
            ref={inputRef}
            type="text"
            value={query}
            aria-label="Search materials and quiz history"
            aria-controls="header-search-results"
            aria-expanded={showResults}
            autoComplete="off"
            placeholder="Search materials or quizzes"
            className="h-10 rounded-none border-[var(--rule)] bg-[var(--paper)] pl-9 pr-9 text-sm shadow-none focus-visible:ring-[var(--signal)]"
            onChange={(event) => setQuery(event.target.value)}
            onFocus={() => setIsFocused(true)}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                setIsFocused(false);
                setIsMobileOpen(false);
                inputRef.current?.blur();
              }
            }}
          />
          {(query || isMobileOpen) && (
            <button
              type="button"
              aria-label={query ? "Clear search" : "Close search"}
              className="absolute right-2 top-1/2 z-10 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-none text-[var(--ink-soft)] hover:bg-[var(--paper-deep)] hover:text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-[var(--signal)]"
              onClick={clearOrClose}
            >
              <X aria-hidden="true" className="h-4 w-4" />
            </button>
          )}
        </form>

        {showResults && (
          <div
            id="header-search-results"
            role="region"
            aria-label="Search results"
            aria-live="polite"
            className="absolute left-0 right-0 top-full z-50 mt-2 max-h-96 overflow-y-auto rounded-none border border-[var(--rule)] bg-[var(--paper)] py-1 text-[var(--ink)] shadow-xl"
          >
            {isLoading ? (
              <p
                role="status"
                className="flex items-center gap-2 px-3 py-4 text-sm text-[var(--ink-soft)]"
              >
                <LoaderCircle
                  aria-hidden="true"
                  className="h-4 w-4 animate-spin"
                />
                Searching your study content...
              </p>
            ) : error ? (
              <p role="alert" className="px-3 py-4 text-sm text-destructive">
                {error}
              </p>
            ) : materialResults.length === 0 && quizResults.length === 0 ? (
              <p className="px-3 py-4 text-sm text-[var(--ink-soft)]">
                No materials or quiz history match “{normalizedQuery}”.
              </p>
            ) : (
              <>
                <SearchResultGroup
                  icon={FileText}
                  label="Study materials"
                  items={materialResults}
                  onSelect={closeSearch}
                />
                <SearchResultGroup
                  icon={History}
                  label="Quiz history"
                  items={quizResults}
                  onSelect={closeSearch}
                />
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
