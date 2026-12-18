import { AuthPageShell, AuthPanelSwitcher } from "@/features/auth";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sign up",
  description:
    "Create a MedQuiz AI account for AI-powered medical quiz practice and review.",
};

export default function Page() {
  return (
    <AuthPageShell>
      <AuthPanelSwitcher initialPanel="sign-up" />
    </AuthPageShell>
  );
}
