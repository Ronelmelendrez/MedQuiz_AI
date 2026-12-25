import {
  AuthPageShell,
  getSafeNextPath,
  UpdatePasswordForm,
} from "@/features/auth";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Update password",
  description: "Choose a new password for your MedQuiz AI account.",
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
      <UpdatePasswordForm next={next} />
    </AuthPageShell>
  );
}
