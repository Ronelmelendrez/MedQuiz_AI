import { AuthPageShell, AuthPanelSwitcher } from "@/features/auth";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sign up",
};

export default function Page() {
  return (
    <AuthPageShell>
      <AuthPanelSwitcher initialPanel="sign-up" />
    </AuthPageShell>
  );
}
