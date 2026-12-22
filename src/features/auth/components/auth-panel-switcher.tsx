"use client";

import { useState } from "react";
import { LoginForm } from "./login-form";
import { SignUpForm } from "./sign-up-form";
import styles from "@/shared/ui/auth.module.css";

type AuthPanel = "login" | "sign-up";

export function AuthPanelSwitcher({
  initialPanel = "login",
}: {
  initialPanel?: AuthPanel;
}) {
  const [activePanel, setActivePanel] = useState<AuthPanel>(initialPanel);

  return (
    <div key={activePanel} className={styles.cardEnter}>
      {activePanel === "login" ? (
        <LoginForm onCreateAccount={() => setActivePanel("sign-up")} />
      ) : (
        <SignUpForm onBackToLogin={() => setActivePanel("login")} />
      )}
    </div>
  );
}
