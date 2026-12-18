import { UpdatePasswordForm } from "@/features/auth";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Update password",
  description:
    "Choose a new password for your MedQuiz AI account.",
};

export default function Page() {
  return (
    <div className="flex min-h-svh w-full items-center justify-center p-6 md:p-10">
      <div className="w-full max-w-sm">
        <UpdatePasswordForm />
      </div>
    </div>
  );
}
