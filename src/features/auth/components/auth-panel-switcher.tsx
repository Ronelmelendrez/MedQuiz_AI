"use client";

import { useState } from "react";
import { LoginForm } from "./login-form";
import { SignUpForm } from "./sign-up-form";

type AuthPanel = "login" | "sign-up";

export function AuthPanelSwitcher({
  initialPanel = "login",
}: {
  initialPanel?: AuthPanel;
}) {
  const [activePanel, setActivePanel] = useState<AuthPanel>(initialPanel);

  return (
    <div
      key={activePanel}
      className="animate-in fade-in slide-in-from-right-3 duration-300 motion-reduce:animate-none"
    >
      {activePanel === "login" ? (
        <LoginForm onCreateAccount={() => setActivePanel("sign-up")} />
      ) : (
        <SignUpForm onBackToLogin={() => setActivePanel("login")} />
      )}
    </div>
  );
}
