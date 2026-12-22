import { expect, test } from "@playwright/test";

test("marketing page has primary actions", async ({ page }) => {
  await page.goto("/");

  await expect(
    page.getByRole("heading", {
      name: "Your course materials, ready for exam practice.",
    }),
  ).toBeVisible();
  await expect(
    page.getByText(
      "Venous return rises during exercise. By which mechanism does stroke volume increase?",
    ),
  ).toBeVisible();
  await expect(
    page.getByText(
      "Turn lecture notes, slides, and PDFs into focused medical exam questions. Clear explanations and topic insights help you spot gaps and decide what to review next.",
    ),
  ).toBeInViewport();
  await expect(
    page.getByRole("link", { name: "See how it works" }),
  ).toHaveAttribute("href", "#how-it-works");
  await expect(
    page.getByRole("link", { name: "Create your account" }).first(),
  ).toBeInViewport();
  const loginLink = page.getByRole("link", {
    name: "Log in",
    includeHidden: true,
  });
  await expect(loginLink).toHaveAttribute("href", "/auth/login");
  if ((page.viewportSize()?.width ?? 0) < 640) {
    await expect(loginLink).toBeHidden();
  } else {
    await expect(loginLink).toBeVisible();
  }
  await expect(
    page.getByRole("heading", {
      name: "Turn your course materials into an intentional study loop.",
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", {
      name: "Spend less time guessing what to study next.",
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", {
      name: "Get focused practice from the materials you already have.",
    }),
  ).toBeVisible();
});

test("login page is accessible", async ({ page }) => {
  await page.goto("/auth/login", { waitUntil: "domcontentloaded" });

  await expect(
    page.getByRole("heading", { name: "Sign in to MedQuiz" }),
  ).toBeVisible();
  await expect(page.getByLabel("Email address")).toBeVisible();
  await expect(page.getByLabel("Password")).toBeVisible();
});
