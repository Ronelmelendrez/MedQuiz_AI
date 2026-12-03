import { AuthPageShell, AuthPanelSwitcher } from "@/features/auth";

export default function Page() {
  return (
    <AuthPageShell>
      <AuthPanelSwitcher />
    </AuthPageShell>
  );
}
