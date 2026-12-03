import { expect, test } from "@playwright/test";

test("marketing page has primary actions", async ({ page }) => {
  await page.goto("/");

  await expect(
    page.getByRole("heading", {
      name: "Study with intention. Practice with confidence.",
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "See how it works" }),
  ).toHaveAttribute("href", "#how-it-works");
  await expect(
    page.getByRole("link", { name: "Create your account" }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Log in" })).toBeVisible();
});

test("login page is accessible", async ({ page }) => {
  await page.goto("/auth/login", { waitUntil: "domcontentloaded" });

  await expect(page.getByRole("heading", { name: "Login" })).toBeVisible();
  await expect(page.getByLabel("Email")).toBeVisible();
  await expect(page.getByLabel("Password")).toBeVisible();
});
