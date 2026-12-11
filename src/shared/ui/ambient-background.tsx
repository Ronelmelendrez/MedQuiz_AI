"use client";

import { useEffect, useRef } from "react";
import styles from "./ambient-background.module.css";

/**
 * Decorative animated gradient mesh for marketing/auth surfaces.
 *
 * Motion is paused when the element scrolls off-screen or the document
 * is hidden, so the compositor does no work for invisible layers.
 * Reduced-motion handling lives in the stylesheet.
 */
export function AmbientBackground({ className }: { className?: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    let onScreen = true;
    const sync = () => {
      el.dataset.paused = String(!onScreen || document.hidden);
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        onScreen = entry.isIntersecting;
        sync();
      },
      { threshold: 0 },
    );
    observer.observe(el);
    document.addEventListener("visibilitychange", sync);
    sync();

    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className={className ? `${styles.ambient} ${className}` : styles.ambient}
    >
      <span className={styles.band} />
      <span className={styles.vignette} />
      <span className={styles.grain} />
    </div>
  );
}
