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

// Reset, then open registration (attendees register before the admin logs in).
export async function resetEvent({ registrationOpen = true } = {}): Promise<void> {
  const { error } = await service.rpc("reset_event");
  if (error) throw error;
  const { error: openError } = await service.from("event_state").update({ registration_open: registrationOpen }).eq("id", 1);
  if (openError) throw openError;
}

// The event code from .env.local (the app container reads the same file).
export const EVENT_CODE = process.env.EVENT_CODE ?? "";

// answers.server.ts imports "server-only", which refuses to load outside Next,
// so read the answer map from the source text instead.
export function readAnswers(): Record<string, number> {
  const source = readFileSync("src/content/answers.server.ts", "utf8");
  return Object.fromEntries([...source.matchAll(/^\s+(\w+):\s*(\d+),/gm)].map((m) => [m[1], Number(m[2])]));
}

// Same for RECALL_ANSWERS ("aeruba-q1": 1, …).
export function readRecallAnswers(): Record<string, number> {
  const source = readFileSync("src/content/answers.server.ts", "utf8");
  return Object.fromEntries([...source.matchAll(/^\s+"([\w-]+)":\s*(\d+),/gm)].map((m) => [m[1], Number(m[2])]));
}

// A separate browser context = a separate phone with its own localStorage.
export async function newPhone(browser: Browser): Promise<Page> {
  const context = await browser.newContext();
  // The launch pad's first-visit tour (LaunchTour.tsx) covers the pad until it is
  // tapped through; these phones have seen it.
  await context.addInitScript(() => {
    try {
      localStorage.setItem("jva:tour-done", "1");
    } catch {
      // about:blank has no storage
    }
  });
  return context.newPage();
}

export async function register(
  page: Page,
  person: {
    name: string;
    // Pitching founders pick their startup instead of a role.
    role: "founder" | "student" | "investor";
    startup?: string;
    sectors: string[];
    email?: string;
    instagram?: string;
    linkedin?: string;
  },
): Promise<void> {
  // Like scanning the QR on a name card: the code is pre-filled (F2).
  await page.goto(`/register?code=${encodeURIComponent(EVENT_CODE)}`);
  await expect(page.getByLabel("Event code")).toHaveValue(EVENT_CODE);

  // Step 1: about you
  await page.getByLabel("Your name").fill(person.name);
  if (person.startup) {
    // The startup list is a pixel dropdown (not a native <select>).
    await page.getByRole("combobox", { name: "Which startup are you pitching with?" }).click();
    await page.getByRole("option", { name: person.startup }).click();
  } else {
    await page.getByText(person.role, { exact: true }).click();
  }
  await page.getByRole("button", { name: "Next page", exact: true }).click();

  // Step 2: interests
  await expect(page.getByRole("heading", { name: "Your interests" })).toBeVisible();
  for (const sector of person.sectors) await page.getByText(sector, { exact: true }).click();
  await page.getByRole("button", { name: "Next page", exact: true }).click();

  // Step 3: stay connected
  await expect(page.getByRole("heading", { name: "Stay connected" })).toBeVisible();
  await page.getByLabel("Email", { exact: true }).fill(person.email ?? `${person.name.toLowerCase()}@example.com`);
  if (person.instagram) await page.getByLabel(/Instagram handle/).fill(person.instagram);
  if (person.linkedin) await page.getByLabel(/LinkedIn profile link/).fill(person.linkedin);
  await page.getByRole("button", { name: "Join the Fund" }).click();
  // New attendees land on the launch pad (the rocket home screen).
  await expect(page).toHaveURL(/\/launchpad$/);
  // The name chip (top right): the name has its own span, the role sits beside it.
  await expect(page.locator(".lp-chip-name", { hasText: person.name })).toBeVisible();
}

// On the launch pad, send the astronaut into a section of the rocket by its
// sign. Focus + Enter rather than a click: in dev mode Next's "N" badge can sit
// on top of things near the screen edge.
export async function enterSection(page: Page, name: string | RegExp): Promise<void> {
  const button = page.getByRole("navigation", { name: "Rocket sections" }).getByRole("button", { name });
  await expect(button).toBeEnabled({ timeout: 15_000 });
  await button.focus();
  await button.press("Enter");
}

// Click an admin button and wait until the panel shows the flipped label,
// i.e. the action finished and the overview reloaded.
export async function adminToggle(host: Page, name: string, flippedTo: string): Promise<void> {
  await host.getByRole("button", { name, exact: true }).click();
  await expect(host.getByRole("button", { name: flippedTo, exact: true })).toBeVisible();
}

// Push a startup's fader on the Term Sheet (fuel bay) up n steps of ¥50,000,
// with the keyboard: each Arrow Up is one step.
export async function addSteps(page: Page, startup: string, n: number): Promise<void> {
  const fader = page.getByRole("slider", { name: startup, exact: true });
  for (let i = 0; i < n; i++) await fader.press("ArrowUp");
}

// On the open term sheet (after pressing Invest): sign with a drawn stroke,
// like a finger on the pad, press "Sign & invest" and wait for the stamp.
export async function signSheet(page: Page): Promise<void> {
  const sheet = page.getByRole("dialog", { name: "Term sheet" });
  const sign = sheet.getByRole("button", { name: "Sign & invest" });
  await expect(sign).toBeDisabled(); // nothing signed yet
  const box = await sheet.getByTestId("signature-pad").boundingBox();
  if (!box) throw new Error("signature pad is not on screen");
  const x = box.x + 24;
  const y = box.y + box.height * 0.6;
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (const [dx, dy] of [[40, -18], [80, 8], [120, -14], [160, 6]]) await page.mouse.move(x + dx, y + dy, { steps: 4 });
  await page.mouse.up();
  await sign.click();
  await expect(sheet.getByRole("status")).toHaveText("Deal closed!");
}

export async function shot(page: Page, name: string): Promise<void> {
  await page.screenshot({ path: `test-results/screens/${name}.png`, fullPage: true });
}
