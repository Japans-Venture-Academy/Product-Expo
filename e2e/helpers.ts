import { readFileSync } from "node:fs";

import { expect, type Browser, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(url ?? "")) {
  throw new Error(`e2e tests only run against the local Supabase, got ${url}`);
}

const service = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

export async function resetEvent(): Promise<void> {
  const { error } = await service.rpc("reset_event");
  if (error) throw error;
}

// answers.server.ts imports "server-only", which refuses to load outside Next,
// so read the answer map from the source text instead.
export function readAnswers(): Record<string, number> {
  const source = readFileSync("src/content/answers.server.ts", "utf8");
  return Object.fromEntries([...source.matchAll(/^\s+(\w+):\s*(\d+),/gm)].map((m) => [m[1], Number(m[2])]));
}

// A separate browser context = a separate phone with its own localStorage.
export async function newPhone(browser: Browser): Promise<Page> {
  const context = await browser.newContext();
  return context.newPage();
}

export async function register(
  page: Page,
  person: { name: string; role: "founder" | "student" | "investor"; startup?: string; sectors: string[]; instagram?: string; linkedin?: string },
): Promise<void> {
  await page.goto("/");
  await expect(page).toHaveURL(/\/register/);
  await page.getByLabel("Your name").fill(person.name);
  await page.getByText(person.role, { exact: true }).click();
  if (person.startup) await page.getByLabel("Are you pitching today?").selectOption({ label: person.startup });
  for (const sector of person.sectors) await page.getByText(sector, { exact: true }).click();
  if (person.instagram) await page.getByLabel(/Instagram handle/).fill(person.instagram);
  if (person.linkedin) await page.getByLabel(/LinkedIn profile URL/).fill(person.linkedin);
  await page.getByRole("button", { name: "Join the Expo" }).click();
  await expect(page.getByRole("heading", { name: `Hi, ${person.name}` })).toBeVisible();
}

// Click an admin button and wait until the panel shows the flipped label,
// i.e. the action finished and the overview reloaded.
export async function adminToggle(host: Page, name: string, flippedTo: string): Promise<void> {
  await host.getByRole("button", { name, exact: true }).click();
  await expect(host.getByRole("button", { name: flippedTo, exact: true })).toBeVisible();
}

export async function shot(page: Page, name: string): Promise<void> {
  await page.screenshot({ path: `test-results/screens/${name}.png`, fullPage: true });
}
