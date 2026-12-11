"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import styles from "./reveal.module.css";

// useLayoutEffect warns during SSR; this component renders on the server
// first, so fall back to useEffect there (arming happens after mount).
const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

/**
 * Scroll-reveal wrapper: fades/rises its content in the first time it
 * enters the viewport, then never animates again.
 *
 * The hidden start state is only applied after mount ("armed"), so
 * content stays visible without JavaScript and for reduced-motion
 * users. Use `delay` (ms) to stagger siblings in a grid.
 */
export function Reveal({
  children,
  className,
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [armed, setArmed] = useState(false);
  const [revealed, setRevealed] = useState(false);

  useIsomorphicLayoutEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setRevealed(true);
      return;
    }
    setArmed(true);
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!armed || revealed || !el) return;

    if (!("IntersectionObserver" in window)) {
      setRevealed(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setRevealed(true);
          observer.disconnect();
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -8% 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [armed, revealed]);

  return (
    <div
      ref={ref}
      data-armed={armed || undefined}
      data-revealed={revealed || undefined}
      className={className ? `${styles.reveal} ${className}` : styles.reveal}
      style={{ "--reveal-delay": `${delay}ms` } as CSSProperties}
    >
      {children}
    </div>
  );
}
