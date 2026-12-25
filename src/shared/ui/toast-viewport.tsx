"use client";

import { useTheme } from "next-themes";
import { Toaster } from "sonner";
import { toastClassName } from "./toast";

export function ToastViewport() {
  const { resolvedTheme } = useTheme();

  return (
    <Toaster
      theme={resolvedTheme === "dark" ? "dark" : "light"}
      position="top-right"
      visibleToasts={1}
      closeButton={false}
      duration={4000}
      toastOptions={{
        className: toastClassName,
        duration: 4000,
      }}
      mobileOffset={{ top: 16, left: 16, right: 16 }}
      containerAriaLabel="Notifications"
    />
  );
}
