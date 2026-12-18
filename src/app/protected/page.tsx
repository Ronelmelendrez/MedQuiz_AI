import { redirect } from "next/navigation";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Protected",
};

export default function ProtectedPage() {
  redirect("/dashboard");
}
