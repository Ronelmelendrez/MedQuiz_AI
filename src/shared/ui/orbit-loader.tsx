"use client";

import { useEffect, useRef } from "react";
import styles from "./orbit-loader.module.css";

// Fibonacci sphere: evenly spread points, no random clumping.
const POINT_COUNT = 380;
const POINTS = Array.from({ length: POINT_COUNT }, (_, i) => {
  const phi = Math.acos(1 - (2 * (i + 0.5)) / POINT_COUNT);
  const theta = Math.PI * (1 + Math.sqrt(5)) * i;
  return {
    x: Math.sin(phi) * Math.cos(theta),
    y: Math.cos(phi),
    z: Math.sin(phi) * Math.sin(theta),
  };
});

/**
 * Dotted-orbit sphere loader ("stop using spinners"): hundreds of
 * particles on a rotating sphere, depth-shaded front-to-back, with an
 * optional status label beneath.
 *
 * Canvas-rendered (380 points, one rAF loop). Pauses off-screen and
 * when the tab is hidden; draws a single static frame for
 * prefers-reduced-motion users. Colour follows the theme's --primary.
 */
export function OrbitLoader({
  size = 176,
  label,
  className,
}: {
  size?: number;
  label?: string;
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    let playing = false;
    let rafId = 0;
    let lastTime = 0;
    let angleY = 0.6;
    let color = getComputedStyle(canvas).color;

    const resize = () => {
      canvas.width = Math.round(size * dpr);
      canvas.height = Math.round(size * dpr);
      color = getComputedStyle(canvas).color;
      draw(0);
    };

    const draw = (elapsedMs: number) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);
      ctx.fillStyle = color;

      const angleX = 0.42 + Math.sin(elapsedMs * 0.00025) * 0.18;
      const cosY = Math.cos(angleY);
      const sinY = Math.sin(angleY);
      const cosX = Math.cos(angleX);
      const sinX = Math.sin(angleX);
      const radius = size * 0.42;
      const center = size / 2;

      for (const point of POINTS) {
        const x1 = point.x * cosY + point.z * sinY;
        const z1 = -point.x * sinY + point.z * cosY;
        const y2 = point.y * cosX - z1 * sinX;
        const z2 = point.y * sinX + z1 * cosX;

        const perspective = 3 / (3 + z2);
        const depth = (z2 + 1) / 2; // 0 back → 1 front
        ctx.globalAlpha = 0.16 + 0.84 * depth * depth;
        ctx.beginPath();
        ctx.arc(
          center + x1 * radius * perspective,
          center + y2 * radius * perspective,
          Math.max(0.6, size * 0.0075 * perspective * (0.55 + 0.45 * depth)),
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    const tick = (now: number) => {
      if (!playing) return;
      const dt = lastTime ? Math.min(now - lastTime, 50) : 16;
      lastTime = now;
      angleY += dt * 0.00045; // ≈ 26°/s — calm, clearly alive
      draw(now);
      rafId = requestAnimationFrame(tick);
    };

    const start = () => {
      if (playing || reducedMotion) return;
      playing = true;
      lastTime = 0;
      rafId = requestAnimationFrame(tick);
    };

    const stop = () => {
      playing = false;
      cancelAnimationFrame(rafId);
    };

    let onScreen = true;
    const syncPlayback = () => {
      if (onScreen && !document.hidden) start();
      else stop();
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        onScreen = entry.isIntersecting;
        syncPlayback();
      },
      { threshold: 0 },
    );
    observer.observe(canvas);
    document.addEventListener("visibilitychange", syncPlayback);

    // Re-read --primary when the theme class flips on <html>.
    const themeObserver = new MutationObserver(() => {
      color = getComputedStyle(canvas).color;
      if (reducedMotion) draw(0);
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(canvas);
    resize();
    syncPlayback();

    return () => {
      stop();
      observer.disconnect();
      themeObserver.disconnect();
      resizeObserver.disconnect();
      document.removeEventListener("visibilitychange", syncPlayback);
    };
  }, [size]);

  return (
    <div className={className ? `${styles.wrap} ${className}` : styles.wrap}>
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className={styles.canvas}
        style={{ width: size, height: size }}
      />
      {label && (
        <p className={styles.label} role="status">
          {label}
          <span className={styles.dots} aria-hidden="true" />
        </p>
      )}
    </div>
  );
}
