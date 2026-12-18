import { ForgotPasswordForm } from "@/features/auth";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Forgot password",
  description:
    "Request a password reset link for your MedQuiz AI account.",
};

export default function Page() {
  return (
    <div className="flex min-h-svh w-full items-center justify-center p-6 md:p-10">
      <div className="w-full max-w-sm">
        <ForgotPasswordForm />
      </div>
    </div>
  );
}
