import { expect, test } from "@playwright/test";

// The Internship Board quiz runs only in the browser: it needs no database and
// no registration, so this test doesn't reset anything.
test("intern-type quiz ends with a link to the JVA Internship Board", async ({ page }) => {
  await page.goto("/internships");
  await page.getByRole("button", { name: "Decode my type" }).click();

  for (let i = 1; i <= 10; i++) {
    await expect(page.getByText(`Scenario ${i} / 10`)).toBeVisible();
    await page.getByRole("button", { name: "Strongly agree", exact: true }).click();
  }

  // Agreeing with everything ties Catalyst and Hustler; the later type wins.
  await expect(page.getByRole("heading", { name: "The Hustler" })).toBeVisible();
  await expect(page.getByText("Reiwa Pharmaceuticals")).toBeAttached();
  const board = page.getByRole("link", { name: /Browse internships/ });
  await expect(board).toHaveAttribute("href", /^https:\/\/jvainternshipboard\.com\/jobs\?/);
  await expect(board).toHaveAttribute("target", "_blank");

  // The card flips (the corner button works without a pointer too).
  const flip = page.getByRole("button", { name: "Tap to flip" });
  await flip.click();
  await expect(flip).toHaveAttribute("aria-pressed", "true");

  // Remembered on this phone, and can be retaken. Reduced motion stops the
  // iPad's endless "peek" slide: a click that lands as it starts misses the
  // moving Retake button (flaky in CI on 2026-12-15).
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await expect(page.getByRole("heading", { name: "The Hustler" })).toBeVisible();
  await page.getByRole("button", { name: "Retake the quiz" }).click();
  await expect(page.getByText("Scenario 1 / 10")).toBeVisible();
});
