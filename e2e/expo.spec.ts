import { expect, test } from "@playwright/test";

import { STARTUPS } from "../src/content/startups";
import { addSteps, adminToggle, enterSection, EVENT_CODE, newPhone, readAnswers, readRecallAnswers, register, resetEvent, shot } from "./helpers";

// Plan "Verification" → Playwright: register → guess → admin closes guessing
// (phone updates within 5s) → announcement pop-up → Q&A shows up in admin →
// recall round (answers, founder blocked, bonus on close) → Term Sheet
// (personal fund, self-invest impossible, investor count only) → reveal →
// form and reveal groups → stale id goes back to /register.

const LIVE = { timeout: 5_000 }; // "live" = phones see a change within 5s
const PROGRESS = { timeout: 8_000 }; // the investor count polls every ~5s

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
    await register(kenji, { name: "Kenji", role: "founder", startup: "Aeruba", sectors: ["AI", "Healthtech"] });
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
    // Conversation questions are only for registered attendees.
    await expect(stranger.getByRole("heading", { name: "Questions to ask Aiko" })).toHaveCount(0);
    await shot(stranger, "01b-qr-card");
    await stranger.context().close();

    // Kenji is registered: the same card also suggests questions to ask her.
    await kenji.goto(href!);
    await expect(kenji.getByRole("heading", { name: "Questions to ask Aiko" })).toBeVisible();
    await expect(kenji.getByRole("listitem").filter({ hasText: "?" }).first()).toBeVisible();
    await shot(kenji, "01c-qr-card-questions");
  });

  await test.step("admin logs in and opens guessing", async () => {
    await host.goto("/admin");
    await host.getByLabel("Admin password").fill(process.env.ADMIN_PASSWORD!);
    await host.getByRole("button", { name: "Log in" }).click();
    await expect(host.getByRole("heading", { name: "Phases" })).toBeVisible();
    await adminToggle(host, "Open guessing", "Close guessing");
    // Host remote: reads where the evening is from the live state.
    await expect(host.getByTestId("remote-now")).toHaveText("Doors open");
  });

  // The projector laptop: same browser as the admin (shares the login cookie).
  const stage = await host.context().newPage();
  await stage.setViewportSize({ width: 1280, height: 720 });
  const stageMode = stage.locator("[data-mode]");
  await test.step("stage (admin-only) shows the Join screen: code, QR and live counts (F5)", async () => {
    await stage.goto("/stage");
    await expect(stage.getByTestId("stage-code")).toHaveText(EVENT_CODE.toUpperCase());
    await expect(stage.getByRole("img", { name: /QR code to .*\/register\?code=/ })).toBeVisible();
    await expect(stage.getByTestId("stage-counts")).toHaveText("1 student · 1 founder · 0 investors have joined", LIVE);
    await shot(stage, "stage-01-join");
  });

  await test.step("Aiko walks into the rocket's Screening section and lands on the real quiz", async () => {
    await aiko.goto("/launchpad");
    // Guessing is open, so the Screening section is marked live.
    await enterSection(aiko, "Screening (live now)");
    await expect(aiko).toHaveURL(/\/guess$/, { timeout: 15_000 });
  });

  await test.step("stamp office: Aiko files a slip in every crate (all right except one) and gets the Screener stamp", async () => {
    await expect(aiko.getByTestId("screening-status")).toHaveText(/^Tap the true description/, LIVE);
    await expect(aiko.getByTestId("filed-count")).toHaveText(`0 of ${STARTUPS.length} filed`);
    await expect(aiko.getByRole("img", { name: "Screener stamp" })).toHaveCount(0);
    // One startup at a time: tap its crate, then the slip.
    for (const startup of STARTUPS) {
      const pick = startup.id === "weare" ? (answers.weare + 1) % 3 : answers[startup.id];
      await aiko.getByRole("button", { name: `${startup.name} crate` }).click();
      await aiko.getByRole("group", { name: startup.name }).getByRole("radio").nth(pick).check();
      await expect(aiko.getByText("Saving…")).toHaveCount(0);
      await expect(aiko.getByTestId(`crate-status-${startup.id}`)).toHaveText("Filed");
    }
    await expect(aiko.getByTestId("filed-count")).toHaveText(`${STARTUPS.length} of ${STARTUPS.length} filed`);
    // The astronaut flies up and slams it on (a few seconds), right or wrong.
    await expect(aiko.getByRole("img", { name: "Screener stamp" })).toBeVisible();
    await expect(aiko.getByText("Show this at the photobooth")).toBeVisible();
    await shot(aiko, "02-guess");
  });

  await test.step("admin closes guessing → Aiko's phone updates within 5s", async () => {
    const started = Date.now();
    await adminToggle(host, "Close guessing", "Open guessing");
    await expect(aiko.getByTestId("screening-status")).toHaveText("Screening is closed. All 4 crates are filed.", LIVE);
    console.log(`  phone saw "guessing closed" ${Date.now() - started}ms after the admin click`);
    await expect(aiko.getByRole("radio").first()).toBeDisabled();
  });

  await test.step("no tab bar in the stamp office: its Exit goes back to the launch pad, and the astronaut steps out", async () => {
    await expect(aiko.getByRole("navigation", { name: "Main" })).toHaveCount(0);
    // Keyboard, not a click: in dev mode Next's "N" badge sits over the Exit arrow.
    await aiko.getByRole("link", { name: "Exit", exact: true }).press("Enter");
    await expect(aiko).toHaveURL(/\/launchpad$/);
    await expect(aiko.getByRole("navigation", { name: "Main" })).toHaveCount(0);
    // Guessing is closed now: no "live" mark on the Screening section any more.
    const screening = aiko.getByRole("navigation", { name: "Rocket sections" }).getByRole("button", { name: "Screening", exact: true });
    await expect(screening).toBeEnabled({ timeout: 15_000 });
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
    await host.getByLabel("Current pitch").selectOption({ label: "Aeruba" });
    await host.getByRole("button", { name: "Set pitch" }).click();
    await expect(host.getByRole("heading", { name: "Current pitch: Aeruba" })).toBeVisible();
    await adminToggle(host, "Open Q&A", "Close Q&A");
    // The remote follows switches flipped by hand.
    await expect(host.getByTestId("remote-now")).toHaveText("Aeruba Q&A");

    await aiko.goto("/pitch");
    await aiko.getByLabel("Ask the Founder").fill("How do you keep first meetings safe?");
    await aiko.getByRole("button", { name: "Send question" }).click();
    await expect(aiko.getByText("Question sent!")).toBeVisible();
    await expect(host.getByRole("list", { name: "Questions" })).toContainText("How do you keep first meetings safe?", LIVE);
    await expect(host.getByRole("list", { name: "Questions" })).toContainText("Aeruba · Aiko");
  });

  await test.step("recall round: Aiko answers, the founder can't, closing adds the bonus (F3)", async () => {
    const aeruba = STARTUPS.find((s) => s.id === "aeruba")!;
    const recall = readRecallAnswers();
    // ▶ on the host remote: closes Q&A and opens Aeruba's round in one press.
    await host.getByRole("button", { name: "Next step" }).click();
    await expect(host.getByRole("button", { name: "Close recall round" })).toBeVisible();
    await expect(host.getByTestId("remote-now")).toHaveText("Aeruba recall round");
    await expect(host.getByRole("button", { name: "Undo last step" })).toBeDisabled();
    await expect(host.getByRole("button", { name: "Open Q&A", exact: true })).toBeVisible();
    await shot(host, "admin-remote");
    for (const phone of [aiko, kenji]) {
      const dialog = phone.getByRole("dialog", { name: "📣 Announcement" });
      await expect(dialog).toContainText("Recall round: Aeruba, 60 seconds!", LIVE);
      await phone.getByRole("button", { name: "Got it" }).click();
    }
    await expect(aiko.getByText("Recall round open: Aeruba.")).toBeVisible(); // Aiko is on /pitch

    await aiko.goto("/guess");
    await expect(aiko.getByRole("heading", { name: "Round: Aeruba · 3 questions" })).toBeVisible(LIVE);
    for (const q of aeruba.recall) {
      await aiko.getByRole("group", { name: q.question }).getByRole("radio").nth(recall[q.id]).check();
      await expect(aiko.getByText("Saving…")).toHaveCount(0);
    }
    await shot(aiko, "03-recall-round");

    await kenji.goto("/guess");
    await expect(kenji.getByText("You can't answer your own startup's round.")).toBeVisible(LIVE);

    await host.getByRole("button", { name: "Close recall round" }).click();
    await expect(host.getByRole("button", { name: "Open recall round: Aeruba" })).toHaveText("Closed");
    await expect(host.getByTestId("remote-now")).toHaveText("Aeruba round results");
    await expect(aiko.getByTestId("round-result-aeruba")).toHaveText("Round Aeruba: 3/3 · +¥200,000 added to your fund", LIVE);
    await shot(aiko, "04-recall-result");

    // Aiko was the only one allowed to answer, and got all three right.
    await expect(stageMode).toHaveAttribute("data-mode", "recall-results", LIVE);
    await expect(stage.getByTestId("stage-percent-aeruba-q1")).toHaveText("100% got it right", LIVE);
    await shot(stage, "stage-02-recall-results");
  });

  await test.step("Term Sheet (fuel bay): personal fund, faders in ¥50k steps, invest only when fully allocated, only a count while open (F4)", async () => {
    await adminToggle(host, "Open investing", "Close investing");

    // A founder's own tank is locked: no fader, and its info card says why.
    await kenji.goto("/invest");
    await expect(kenji.getByRole("button", { name: "About Aeruba (your startup)" })).toBeVisible(LIVE);
    await expect(kenji.getByRole("slider", { name: "Aeruba" })).toHaveCount(0);
    await kenji.getByRole("button", { name: "About Aeruba (your startup)" }).click();
    await expect(kenji.getByText("You can't invest in your own startup.")).toBeVisible();
    await kenji.getByRole("button", { name: "Close" }).click();
    await expect(kenji.getByText("You can't invest in your own startup.")).toHaveCount(0);

    // Aiko's fund is ¥1,200,000 after a perfect recall round.
    await aiko.goto("/invest");
    await expect(aiko.getByTestId("fund-total")).toHaveText("¥1,200,000", LIVE);
    await expect(aiko.getByTestId("fund-breakdown")).toHaveText("¥1M + ¥200k due-diligence bonus");
    await aiko.getByRole("button", { name: "About CommuMate" }).click();
    await expect(aiko.getByText(STARTUPS.find((s) => s.id === "commumate")!.hook)).toBeVisible(); // shown once investing is open
    await aiko.getByRole("button", { name: "Close" }).click();
    await addSteps(aiko, "CommuMate", 16); // ¥800,000
    await expect(aiko.getByTestId("amount-commumate")).toHaveText("¥800,000");
    await expect(aiko.getByTestId("left-to-invest")).toHaveText("Left to invest ¥400,000");
    await expect(aiko.getByRole("button", { name: "Allocate your whole fund to invest" })).toBeDisabled();
    await addSteps(aiko, "Folio", 8); // ¥400,000: fully allocated
    await addSteps(aiko, "WEARÉ", 1); // nothing left: the fader can't go up
    await expect(aiko.getByTestId("amount-weare")).toHaveText("¥0");
    await aiko.getByRole("button", { name: "Invest", exact: true }).click();
    await expect(aiko.getByText(/Investments saved/)).toBeVisible();
    await shot(aiko, "05-term-sheet");

    // Kenji sees how many people invested, never per-startup amounts.
    await expect(kenji.getByTestId("investor-count")).toHaveText("1 person has invested", PROGRESS);
    await expect(kenji.getByTestId("fund-total")).toHaveText("¥1,000,000");
    await addSteps(kenji, "CommuMate", 5); // ¥250,000
    await addSteps(kenji, "WEARÉ", 15); // ¥750,000
    await kenji.getByRole("button", { name: "Invest", exact: true }).click();
    await expect(kenji.getByText(/Investments saved/)).toBeVisible();
    await expect(aiko.getByTestId("investor-count")).toHaveText("2 people have invested", PROGRESS);
    await expect(aiko.getByText(/raised/)).toHaveCount(0);
    await shot(aiko, "06-investor-count");
  });

  await test.step("reveal quiz and investing results", async () => {
    await adminToggle(host, "Reveal quiz", "Hide quiz results");
    // The stamp office lights each crate: green for a right pick, grey "missed"
    // for a wrong one. The Screener stamp stays: it was for filing all four.
    await aiko.goto("/guess");
    await expect(aiko.getByTestId("crate-status-weare")).toHaveText("Missed", LIVE);
    for (const startup of STARTUPS.filter((s) => s.id !== "weare")) {
      await expect(aiko.getByTestId(`crate-status-${startup.id}`)).toHaveText("Correct");
    }
    await expect(aiko.getByRole("img", { name: "Screener stamp" })).toBeVisible();
    await shot(aiko, "06b-guess-revealed");
    await aiko.goto("/results");
    // Screening 3/4 + recall 3/3 = 6 of 16.
    await expect(aiko.getByTestId("quiz-score")).toHaveText(`${STARTUPS.length - 1 + 3}/16`, LIVE);
    await expect(aiko.getByText("The investment ranking is revealed after investing closes.")).toBeVisible();

    await adminToggle(host, "Close investing", "Open investing");
    await adminToggle(host, "Reveal investing", "Hide investing results");
    await expect(aiko.getByTestId("audience-award")).toHaveText("CommuMate", LIVE);

    // Stage: total first, then one startup per Space, lowest to highest.
    await expect(stageMode).toHaveAttribute("data-mode", "reveal", LIVE);
    await expect(stage.getByTestId("stage-deployed")).toHaveText("¥2,200,000", LIVE);
    for (let i = 0; i < STARTUPS.length; i++) await stage.keyboard.press("Space");
    await expect(stage.getByTestId("stage-audience-award")).toHaveText("CommuMate");
    await shot(stage, "stage-03-reveal");
    await shot(aiko, "07-results");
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
    await shot(aiko, "08-group");
  });

  await test.step("stale id: admin deletes Mei → her next action lands on /register (R4)", async () => {
    host.once("dialog", (dialog) => dialog.accept());
    await host.getByRole("button", { name: "Delete Mei" }).click();
    await expect(host.getByText("Deleted Mei")).toBeVisible();

    await mei.goto("/dashboard");
    await expect(mei).toHaveURL(/\/register\?reason=stale/);
    // Anchored: the hidden (Activity-preserved) dashboard also says "please register again".
    await expect(mei.getByText(/^Please register again/)).toBeVisible();
    await shot(mei, "09-stale-id");
  });
});

test("the stage page is admin-only and never sends the code to others (F5)", async ({ page }) => {
  await page.goto("/stage");
  await expect(page.getByLabel("Admin password")).toBeVisible();
  expect(EVENT_CODE.length).toBeGreaterThan(0);
  expect((await page.content()).toUpperCase()).not.toContain(EVENT_CODE.toUpperCase());
});

test("a phone without a token is sent to /register", async ({ page }) => {
  await page.goto("/invest");
  await expect(page).toHaveURL(/\/register$/);
});

test("registration needs the event code and an open registration (F2)", async ({ page }) => {
  await resetEvent({ registrationOpen: false });
  await page.goto("/register");
  await expect(page.getByText("Registration isn't open yet.")).toBeVisible();
  await resetEvent();
  await expect(page.getByText("Registration isn't open yet.")).toBeHidden({ timeout: 5_000 });

  await page.getByLabel("Event code").fill("WRONG-CODE");
  await page.getByLabel("Your name").fill("Nobody");
  await page.getByText("student", { exact: true }).click();
  await page.getByRole("button", { name: "Next page", exact: true }).click();
  await page.getByText("AI", { exact: true }).click();
  await page.getByRole("button", { name: "Next page", exact: true }).click();
  await page.getByLabel("Email", { exact: true }).fill("nobody@example.com");
  await page.getByRole("button", { name: "Join the Fund" }).click();
  // The server refuses the code and the form jumps back to step 1, where the code is.
  await expect(page.getByRole("alert").filter({ hasText: "That event code doesn't match." })).toBeVisible();
  await expect(page.getByRole("heading", { name: "About you" })).toBeVisible();

  // Letter case doesn't matter.
  await page.getByLabel("Event code").fill(EVENT_CODE.toLowerCase());
  await page.getByRole("button", { name: "Next page", exact: true }).click();
  await page.getByRole("button", { name: "Next page", exact: true }).click();
  await page.getByRole("button", { name: "Join the Fund" }).click();
  await expect(page).toHaveURL(/\/launchpad$/);
  await expect(page.getByText("Nobody ·")).toBeVisible();
});
