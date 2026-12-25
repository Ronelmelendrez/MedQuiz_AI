import {
  AuthPageShell,
  ForgotPasswordForm,
  getSafeNextPath,
} from "@/features/auth";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Forgot password",
  description: "Request a password reset link for your MedQuiz AI account.",
};

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const params = await searchParams;
  const next = getSafeNextPath(
    typeof params.next === "string" ? params.next : undefined,
  );

  return (
    <AuthPageShell>
      <ForgotPasswordForm next={next} />
    </AuthPageShell>
  );
}
