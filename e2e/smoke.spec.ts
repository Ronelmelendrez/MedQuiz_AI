import { expect, test } from "@playwright/test";

test("marketing page has primary actions", async ({ page }) => {
  await page.goto("/");

  await expect(
    page.getByRole("heading", {
      name: "Your course materials, ready for exam practice.",
    }),
  ).toBeVisible();
  await expect(
    page.getByText("AI study practice for medical students"),
  ).toBeInViewport();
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
  await expect(
    page.getByRole("heading", {
      name: "From lecture files to a focused session — in one workspace.",
    }),
  ).toBeVisible();
  await expect(page.getByText("Upload your materials")).toBeVisible();
  await expect(page.getByText("Review before you generate")).toBeVisible();
  await expect(
    page.getByLabel("Illustrative preview of a MedQuiz practice session"),
  ).toBeVisible();
});

test("hero demo button loads another demo item to test", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("medquiz-cookie-consent", "essential");
  });
  await page.goto("/");

  // Starts in the answered state from the design, with the source line.
  await expect(page.getByText("Practice item · Demo").first()).toBeVisible();
  await expect(page.getByText("01 / 20")).toBeVisible();
  await expect(
    page
      .getByText("Correct — the mechanism is marked in the explanation below.")
      .first(),
  ).toBeVisible();
  await expect(
    page.getByText("stroke volume rises with filling"),
  ).toBeVisible();
  await expect(
    page.getByText(/Clinical physiology · Lecture 4, slide 12/),
  ).toBeVisible();
  await expect(
    page.getByText(
      "The item above is a synthetic demonstration. Your items are generated from the files you upload.",
    ),
  ).toBeVisible();

  // "Try another item" loads the next demo item, unanswered, to test.
  await page.getByRole("button", { name: "Try another demo item" }).click();
  await expect(
    page
      .getByText("Plasma osmolality rises after heavy sweating.", {
        exact: false,
      })
      .first(),
  ).toBeVisible();
  await expect(
    page.getByText("Choose an answer to see why it fits."),
  ).toBeVisible();
  const adhOptions = page
    .getByRole("group", {
      name: "02 / 20 demo question options",
    })
    .first();
  await adhOptions.getByRole("button", { name: /Option C:/ }).click();
  await expect(
    page
      .getByText("water follows the medullary gradient back into blood")
      .first(),
  ).toBeVisible();

  // Advance once more, answer wrong, then jump to the last item via dots.
  await page.getByRole("button", { name: "Try another demo item" }).click();
  const respOptions = page
    .getByRole("group", {
      name: "03 / 20 demo question options",
    })
    .first();
  await expect(
    page
      .getByText("A patient hypoventilates during sedation.", {
        exact: false,
      })
      .first(),
  ).toBeVisible();
  await respOptions.getByRole("button", { name: /Option B:/ }).click();
  await expect(
    page.getByText(/Not quite — the correct mechanism is marked/),
  ).toBeVisible();
  await expect(
    page.getByText("PaCO₂ rises and pH falls").first(),
  ).toBeVisible();

  await page.getByRole("button", { name: "Show demo item 5 of 5" }).click();
  await expect(
    page
      .getByText("A child presents with hyperglycemia, ketones", {
        exact: false,
      })
      .first(),
  ).toBeVisible();
  await expect(
    page.getByText("Choose an answer to see why it fits."),
  ).toBeVisible();
});

test("login page is accessible", async ({ page }) => {
  await page.goto("/auth/login", { waitUntil: "domcontentloaded" });

  await expect(
    page.getByRole("heading", { name: "Sign in to MedQuiz" }),
  ).toBeVisible();
  await expect(page.getByLabel("Email address")).toBeVisible();
  await expect(page.getByLabel("Password")).toBeVisible();

  // Desktop: the left panel shows the restyled practice-session card
  // (hero card styling only — no demo question on the login page).
  if ((page.viewportSize()?.width ?? 0) >= 1024) {
    await expect(page.getByText("Practice session")).toBeVisible();
    await expect(page.getByText("Renal physiology")).toBeVisible();
    await expect(
      page.getByText("Practice at your pace. Build understanding as you go."),
    ).toBeVisible();
    await expect(
      page.getByText("Plasma osmolality rises after heavy sweating.", {
        exact: false,
      }),
    ).toHaveCount(0);
  }
});
