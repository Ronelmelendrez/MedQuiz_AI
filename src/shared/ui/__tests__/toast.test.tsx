import { renderToStaticMarkup } from "react-dom/server";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const toastCustom = vi.hoisted(() => vi.fn());

vi.mock("sonner", () => ({
  toast: {
    custom: toastCustom,
    dismiss: vi.fn(),
  },
}));

import { notify } from "../toast";

function renderLatestToast() {
  const renderToast = toastCustom.mock.calls.at(-1)?.[0] as
    ((id: string | number) => ReactNode) | undefined;
  if (!renderToast) throw new Error("No toast was rendered.");
  return renderToStaticMarkup(renderToast("toast-id"));
}

describe("toast notifications", () => {
  beforeEach(() => {
    toastCustom.mockClear();
  });

  it("orders the decorative icon, message, action, and accessible close control", () => {
    notify.success("Material saved.", {
      label: "Undo",
      onClick: vi.fn(),
    });

    const markup = renderLatestToast();
    const iconPosition = markup.indexOf("<svg");
    const messagePosition = markup.indexOf("Material saved.");
    const actionPosition = markup.indexOf(">Undo</button>");
    const closePosition = markup.indexOf('aria-label="Dismiss"');

    expect(iconPosition).toBeGreaterThanOrEqual(0);
    expect(markup).toContain('aria-hidden="true"');
    expect(messagePosition).toBeGreaterThan(iconPosition);
    expect(actionPosition).toBeGreaterThan(messagePosition);
    expect(closePosition).toBeGreaterThan(actionPosition);
    expect(markup).toContain("h-11 w-11");
    expect(markup).not.toContain("rounded-full");
    expect(markup).toContain("bg-transparent");
    expect(markup).toContain("items-center");
    expect(markup).toContain("leading-5");
    expect(markup).toContain("shrink-0");
  });

  it("keeps error messages assertive and never renders an icon-only toast", () => {
    notify.error("");

    const markup = renderLatestToast();

    expect(markup).toContain('role="alert"');
    expect(markup).toContain("Something went wrong. Please try again.");
    expect(markup).toContain('aria-label="Dismiss"');
  });
});
