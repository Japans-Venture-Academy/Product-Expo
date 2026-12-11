import { expect, test } from "@playwright/test";

// The /timeline rocket. `?at=` pins the clock to a time on event day.
test("timeline rocket flies to the item under way", async ({ page }) => {
  await page.goto("/timeline?at=19:30");
  await expect(page.getByText("Now · Startup pitches", { exact: true })).toBeVisible();
  const current = page.locator('li[aria-current="step"]');
  await expect(current).toHaveCount(1);
  await expect(current.getByText("Startup pitches", { exact: true })).toBeVisible();
  // the three items that have started have lit planets
  await expect(page.locator(".tlf-planet.is-lit")).toHaveCount(3);

  await page.goto("/timeline?at=18:30");
  await expect(page.getByText("Lift-off in 15:00", { exact: true })).toBeVisible();
  await expect(page.locator('li[aria-current="step"]')).toHaveCount(0);
});
