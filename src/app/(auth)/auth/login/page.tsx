import { AuthPageShell, AuthPanelSwitcher } from "@/features/auth";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Log in",
  description:
    "Log in to your MedQuiz AI workspace to continue your medical study practice.",
};

export default function Page() {
  return (
    <AuthPageShell>
      <AuthPanelSwitcher />
    </AuthPageShell>
  );
}
