import { expect, test } from "@playwright/test";

import { STARTUPS } from "../src/content/startups";
import { adminToggle, enterSection, newPhone, readAnswers, register, resetEvent, shot } from "./helpers";

// Plan "Verification" → Playwright: register → guess → admin closes guessing
// (phone updates within 5s) → announcement pop-up → Q&A shows up in admin →
// invest (over budget and self-invest rejected, live demand bars) → reveal →
// form and reveal groups → stale id goes back to /register.

const LIVE = { timeout: 5_000 }; // "live" = phones see a change within 5s
const DEMAND = { timeout: 8_000 }; // demand bars poll every ~5s

test("the whole event, end to end", async ({ browser }) => {
  await resetEvent();
  const answers = readAnswers();

  const aiko = await newPhone(browser);
  const kenji = await newPhone(browser);
  const host = await newPhone(browser);

  await test.step("attendees register (a student and a pitching founder)", async () => {
    await register(aiko, {
      name: "Aiko",
      role: "student",
      sectors: ["AI", "Fintech"],
      instagram: "@aiko.t",
      linkedin: "https://www.linkedin.com/in/aiko",
    });
    await shot(aiko, "01-launchpad");
    // The badge page (profile, QR card, internship pick) is one tap away.
    await aiko.getByRole("link", { name: "My badge" }).click();
    await expect(aiko.getByRole("heading", { name: "Hi, Aiko" })).toBeVisible();
    await expect(aiko.getByText("Internship pick for you")).toBeVisible();
    await shot(aiko, "01-dashboard");
    await register(kenji, { name: "Kenji", role: "founder", startup: "Aurora Labs", sectors: ["AI", "Healthtech"] });
  });

  await test.step("QR card: Aiko shows her code, a stranger's phone opens her card", async () => {
    await aiko.getByRole("button", { name: "Show QR" }).click();
    await expect(aiko.getByRole("img", { name: "QR code for Aiko's card" })).toBeVisible();
    const href = await aiko.getByRole("link", { name: "Preview my card" }).getAttribute("href");
    expect(href).toMatch(/\/card\?id=[0-9a-f-]{36}$/);

    // Someone who never registered: the card still opens, without the tab bar.
    const stranger = await newPhone(browser);
    await stranger.goto(href!);
    await expect(stranger.getByRole("heading", { name: "Aiko", level: 1 })).toBeVisible();
    await expect(stranger.getByRole("link", { name: "LinkedIn" })).toHaveAttribute("href", "https://www.linkedin.com/in/aiko");
    await expect(stranger.getByRole("link", { name: "Instagram @aiko.t" })).toHaveAttribute("href", "https://instagram.com/aiko.t");
    await expect(stranger.getByRole("navigation", { name: "Main" })).toHaveCount(0);
    await shot(stranger, "01b-qr-card");
    await stranger.context().close();
  });

  await test.step("admin logs in and opens guessing", async () => {
    await host.goto("/admin");
    await host.getByLabel("Admin password").fill(process.env.ADMIN_PASSWORD!);
    await host.getByRole("button", { name: "Log in" }).click();
    await expect(host.getByRole("heading", { name: "Phases" })).toBeVisible();
    await adminToggle(host, "Open guessing", "Close guessing");
  });

  await test.step("Aiko walks into the rocket's Quiz section and lands on the real quiz", async () => {
    await aiko.goto("/launchpad");
    // Guessing is open, so the Quiz section is marked live.
    await enterSection(aiko, "Quiz (live now)");
    await expect(aiko).toHaveURL(/\/guess$/, { timeout: 15_000 });
  });

  await test.step("Aiko answers the quiz (all right except one)", async () => {
    await expect(aiko.getByText(/Pick the true description/)).toBeVisible(LIVE);
    for (const startup of STARTUPS) {
      const pick = startup.id === "tsugi" ? (answers.tsugi + 1) % 3 : answers[startup.id];
      await aiko.getByRole("group", { name: startup.name }).getByRole("radio").nth(pick).check();
      await expect(aiko.getByText("Saving…")).toHaveCount(0);
    }
    await expect(aiko.getByText(`(${STARTUPS.length}/${STARTUPS.length} answered)`)).toBeVisible();
    await shot(aiko, "02-guess");
  });

  await test.step("admin closes guessing → Aiko's phone updates within 5s", async () => {
    const started = Date.now();
    await adminToggle(host, "Close guessing", "Open guessing");
    await expect(aiko.getByText("Guessing is closed right now")).toBeVisible(LIVE);
    console.log(`  phone saw "guessing closed" ${Date.now() - started}ms after the admin click`);
    await expect(aiko.getByRole("radio").first()).toBeDisabled();
  });

  await test.step("the Home tab goes back to the launch pad, and the astronaut steps out", async () => {
    // Keyboard, not a click: in dev mode Next's "N" badge sits over the Home tab.
    await aiko.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Home" }).press("Enter");
    await expect(aiko).toHaveURL(/\/launchpad$/);
    await expect(aiko.getByRole("navigation", { name: "Main" })).toHaveCount(0);
    // Guessing is closed now: no "live" mark on the Quiz section any more.
    await expect(aiko.getByRole("navigation", { name: "Rocket sections" }).getByRole("button", { name: "Quiz", exact: true })).toBeEnabled({
      timeout: 15_000,
    });
  });

  await test.step("announcement pops up once per seq; late joiners don't see old ones", async () => {
    await host.getByLabel("Announcement").fill("Pitches start in 5 minutes!");
    await host.getByRole("button", { name: "Send announcement" }).click();
    // Start the 5s "live" clock once the change is saved, not at the click: in
    // dev mode the first call of an action can include compiling it.
    await expect(host.getByText("Announcement sent")).toBeVisible();
    for (const phone of [aiko, kenji]) {
      const dialog = phone.getByRole("dialog", { name: "📣 Announcement" });
      await expect(dialog).toContainText("Pitches start in 5 minutes!", LIVE);
      await phone.getByRole("button", { name: "Got it" }).click();
      await expect(dialog).toBeHidden();
    }
    await aiko.reload();
    await aiko.waitForTimeout(4_000); // more than one poll
    await expect(aiko.getByRole("dialog")).toHaveCount(0);
  });

  const mei = await newPhone(browser);
  await test.step("a late joiner registers without the stale pop-up", async () => {
    await register(mei, { name: "Mei", role: "investor", sectors: ["Climate"] });
    await mei.waitForTimeout(4_000);
    await expect(mei.getByRole("dialog")).toHaveCount(0);
  });

  await test.step("Q&A: Aiko asks the pitching startup, the question shows up in admin", async () => {
    await host.getByLabel("Current pitch").selectOption({ label: "Aurora Labs" });
    await host.getByRole("button", { name: "Set pitch" }).click();
    await expect(host.getByRole("heading", { name: "Current pitch: Aurora Labs" })).toBeVisible();
    await adminToggle(host, "Open Q&A", "Close Q&A");

    await aiko.goto("/pitch");
    await aiko.getByLabel("Ask Aurora Labs a question").fill("Who pays for the triage?");
    await aiko.getByRole("button", { name: "Send question" }).click();
    await expect(aiko.getByText("Question sent!")).toBeVisible();
    await expect(host.getByRole("list", { name: "Questions" })).toContainText("Who pays for the triage?", LIVE);
    await expect(host.getByRole("list", { name: "Questions" })).toContainText("Aurora Labs · Aiko");
  });

  await test.step("investing: self-invest impossible, sliders stop at the budget, demand bars update", async () => {
    await adminToggle(host, "Open investing", "Close investing");

    await kenji.goto("/invest");
    await expect(kenji.getByText("You can't invest in your own startup.")).toBeVisible(LIVE);
    await expect(kenji.getByRole("slider", { name: "Aurora Labs" })).toHaveCount(0);

    await aiko.goto("/invest");
    await aiko.getByRole("slider", { name: "Kumo Pay" }).fill("600000");
    await expect(aiko.getByTestId("budget-left")).toHaveText("¥400,000");
    // Asking for ¥600,000 more only gets what's left: the total can't pass the budget.
    // (The server rejects over-budget totals too; see the db tests.)
    await aiko.getByRole("slider", { name: "Midori Grid" }).fill("600000");
    await expect(aiko.getByRole("slider", { name: "Midori Grid" })).toHaveValue("400000");
    await expect(aiko.getByTestId("budget-left")).toHaveText("¥0");
    await shot(aiko, "03-full-tank");

    await aiko.getByRole("button", { name: "Save investments" }).click();
    await expect(aiko.getByText(/Investments saved/)).toBeVisible();

    // Kenji's phone picks up Aiko's investment from the totals view.
    await expect(kenji.getByTestId("demand-kumo")).toHaveText("¥600,000 raised · 1 investor", DEMAND);
    await kenji.getByRole("slider", { name: "Kumo Pay" }).fill("250000");
    await kenji.getByRole("button", { name: "Save investments" }).click();
    await expect(kenji.getByText(/Investments saved/)).toBeVisible();
    await expect(aiko.getByTestId("demand-kumo")).toHaveText("¥850,000 raised · 2 investors", DEMAND);
    await shot(aiko, "04-demand-bars");
  });

  await test.step("reveal quiz and investing results", async () => {
    await adminToggle(host, "Reveal quiz", "Hide quiz results");
    await aiko.goto("/results");
    await expect(aiko.getByTestId("quiz-score")).toHaveText(`${STARTUPS.length - 1}/${STARTUPS.length}`, LIVE);
    await expect(aiko.getByText("The investment ranking is revealed after investing closes.")).toBeVisible();

    await adminToggle(host, "Close investing", "Open investing");
    await adminToggle(host, "Reveal investing", "Hide investing results");
    await expect(aiko.getByTestId("audience-award")).toHaveText("Kumo Pay", LIVE);
    await shot(aiko, "05-results");
  });

  await test.step("form and reveal groups; links are built from validated values", async () => {
    await host.getByRole("button", { name: "Form groups" }).click();
    await expect(host.getByText("Groups formed")).toBeVisible();
    await adminToggle(host, "Reveal groups", "Groups revealed");
    await expect(host.getByRole("button", { name: "Form groups" })).toBeDisabled();

    await aiko.goto("/group");
    await expect(aiko.getByTestId("group-color")).toHaveText("Red", LIVE);
    await expect(aiko.getByText("Kenji")).toBeVisible();
    await expect(aiko.getByRole("link", { name: "Instagram" })).toHaveAttribute("href", "https://instagram.com/aiko.t");
    await expect(aiko.getByRole("link", { name: "LinkedIn" })).toHaveAttribute("href", "https://www.linkedin.com/in/aiko");
    await shot(aiko, "06-group");
  });

  await test.step("stale id: admin deletes Mei → her next action lands on /register (R4)", async () => {
    host.once("dialog", (dialog) => dialog.accept());
    await host.getByRole("button", { name: "Delete Mei" }).click();
    await expect(host.getByText("Deleted Mei")).toBeVisible();

    await mei.goto("/dashboard");
    await expect(mei).toHaveURL(/\/register\?reason=stale/);
    // Anchored: the hidden (Activity-preserved) dashboard also says "please register again".
    await expect(mei.getByText(/^Please register again/)).toBeVisible();
    await shot(mei, "07-stale-id");
  });
});

test("a phone without a token is sent to /register", async ({ page }) => {
  await page.goto("/invest");
  await expect(page).toHaveURL(/\/register$/);
});
