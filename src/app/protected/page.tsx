import { redirect } from "next/navigation";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Protected",
  description:
    "Redirecting you to your MedQuiz AI dashboard.",
};

export default function ProtectedPage() {
  redirect("/dashboard");
}
