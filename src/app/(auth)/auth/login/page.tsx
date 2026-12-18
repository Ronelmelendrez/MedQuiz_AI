import { AuthPageShell, AuthPanelSwitcher } from "@/features/auth";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Log in",
};

export default function Page() {
  return (
    <AuthPageShell>
      <AuthPanelSwitcher />
    </AuthPageShell>
  );
}
