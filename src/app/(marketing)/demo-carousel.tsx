"use client";

import { useState } from "react";
import { DEMO_ITEMS } from "./demo-items";
import { DemoPracticeItem } from "./demo-practice-item";

/**
 * Hero demo carousel: cycles through all synthetic demo items so the
 * action button tests another item instead of retrying the same one.
 * The first item loads in the answered state (as designed); items
 * reached via the button or dots load unanswered, ready to try.
 */
export function HeroDemoCarousel() {
  const [index, setIndex] = useState(0);
  const [hasNavigated, setHasNavigated] = useState(false);

  const item = DEMO_ITEMS[index];
  const count = DEMO_ITEMS.length;

  const goTo = (next: number) => {
    setHasNavigated(true);
    setIndex(((next % count) + count) % count);
  };

  if (!item) return null;

  return (
    <div>
      <DemoPracticeItem
        key={item.id}
        item={item}
        showCaption
        startsAnswered={!hasNavigated}
        animateOnMount={hasNavigated}
        actionLabel="Try another item"
        actionAriaLabel="Try another demo item"
        onAction={() => goTo(index + 1)}
      />

      <div
        className="relative z-10 -mt-1 flex items-center justify-center gap-2 px-6 pb-2"
        role="group"
        aria-label="Demo items"
      >
        {DEMO_ITEMS.map((demo, i) => {
          const isActive = i === index;
          return (
            <button
              key={demo.id}
              type="button"
              onClick={() => goTo(i)}
              aria-label={`Show demo item ${i + 1} of ${count}`}
              aria-current={isActive ? "true" : undefined}
              className={`h-2.5 w-2.5 rounded-full transition-all focus-visible:ring-2 focus-visible:ring-[#f5efe0] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0d2b23] focus-visible:outline-none ${
                isActive
                  ? "w-7 bg-[#f2cf5b]"
                  : "bg-[#f5efe0]/40 hover:bg-[#f5efe0]/80"
              }`}
            />
          );
        })}
      </div>
    </div>
  );
}
