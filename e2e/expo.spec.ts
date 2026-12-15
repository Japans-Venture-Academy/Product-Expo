import { expect, test } from "@playwright/test";

import { STARTUPS } from "../src/content/startups";
import { addSteps, adminToggle, enterSection, EVENT_CODE, newPhone, readAnswers, readRecallAnswers, register, resetEvent, shot, signSheet } from "./helpers";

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
    // The Dashboard (a computer with Mission, Crew and Results tabs) is one tap away.
    await aiko.getByRole("button", { name: /dashboard/i }).click();
    await expect(aiko.getByRole("heading", { name: "Hi, Aiko" })).toBeVisible();
    await expect(aiko.getByRole("heading", { name: "Mission log" })).toBeVisible();
    await shot(aiko, "01-dashboard");
    await register(kenji, { name: "Kenji", role: "founder", startup: "Aeruba", sectors: ["AI", "Healthtech"] });
  });

  await test.step("QR card: Aiko shows her code, a stranger's phone opens her card", async () => {
    // The launch pad's name chip is the QR card button.
    await aiko.goto("/launchpad");
    await aiko.getByRole("button", { name: /My QR/ }).click();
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

  await test.step("stamp office: Aiko files every cassette (all right except one) and gets the Screener stamp", async () => {
    const all = STARTUPS.length * 2;
    await expect(aiko.getByTestId("screening-status")).toHaveText(/^Pick the true description/, LIVE);
    await expect(aiko.getByTestId("filed-count")).toHaveText(`0 of ${all} answered`);
    await expect(aiko.getByRole("img", { name: "Screener stamp" })).toHaveCount(0);
    const numbers = readRecallAnswers(); // the quoted keys hold the number answers too ("aeruba-n": 1)
    // One startup at a time: tap its cassette, then its two questions.
    for (const startup of STARTUPS) {
      const pick = startup.id === "weare" ? (answers.weare + 1) % 3 : answers[startup.id];
      await aiko.getByRole("button", { name: `${startup.name} cassette` }).click();
      await aiko.getByRole("group", { name: startup.name }).getByRole("radio").nth(pick).check();
      await expect(aiko.getByText("Saving…")).toHaveCount(0);
      await expect(aiko.getByTestId(`crate-status-${startup.id}`)).toHaveText("1 of 2");
      // "Guess the number" (2026-12-11): its own group, named by the question.
      await aiko.getByRole("group", { name: startup.number.question }).getByRole("radio").nth(numbers[startup.number.id]).check();
      await expect(aiko.getByText("Saving…")).toHaveCount(0);
      await expect(aiko.getByTestId(`crate-status-${startup.id}`)).toHaveText("Filed");
    }
    await expect(aiko.getByTestId("filed-count")).toHaveText(`${all} of ${all} answered`);
    // The astronaut flies up and slams it on (a few seconds), right or wrong.
    await expect(aiko.getByRole("img", { name: "Screener stamp" })).toBeVisible();
    await expect(aiko.getByText("Stamped on your badge")).toBeVisible();
    await shot(aiko, "02-guess");
  });

  await test.step("admin closes guessing → Aiko's phone updates within 5s", async () => {
    const started = Date.now();
    await adminToggle(host, "Close guessing", "Open guessing");
    await expect(aiko.getByTestId("screening-status")).toHaveText(`Deal Screening is closed. All ${STARTUPS.length * 2} answers are in.`, LIVE);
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
    await expect(host.getByRole("heading", { name: "On stage: Aeruba" })).toBeVisible();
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
      // during a round the pop-up offers "Answer now" (to /guess) or "Later"
      await expect(dialog.getByRole("link", { name: "Answer now" })).toHaveAttribute("href", "/guess");
      await dialog.getByRole("button", { name: "Later" }).click();
      await expect(dialog).toBeHidden();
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

    // Aiko's fund is ¥1,300,000: +¥100k for 9/10 in Deal Screening (2026-12-11)
    // and +¥200k for a perfect recall round.
    await aiko.goto("/invest");
    // The header's gold number is what's left to invest (2026-12-15); nothing placed yet.
    await expect(aiko.getByTestId("fund-total")).toHaveText("Left to invest ¥1,300,000", LIVE);
    await aiko.getByRole("button", { name: "About CommuMate" }).click();
    await expect(aiko.getByText(STARTUPS.find((s) => s.id === "commumate")!.hook)).toBeVisible(); // shown once investing is open
    // The investment brief (2026-12-11): sent only now that guessing is closed and investing is open.
    await aiko.getByRole("button", { name: "Read the brief" }).click();
    const brief = aiko.getByRole("dialog", { name: "CommuMate brief" });
    await expect(brief).toContainText("Next milestone");
    await expect(brief).toContainText("Open question");
    await shot(aiko, "05a-brief");
    await brief.getByRole("button", { name: "Back to the bay" }).click();
    await expect(brief).toHaveCount(0);
    await aiko.getByRole("button", { name: "Close" }).click();
    await addSteps(aiko, "CommuMate", 16); // ¥800,000
    await expect(aiko.getByTestId("amount-commumate")).toHaveText("¥800,000");
    await expect(aiko.getByTestId("fund-total")).toHaveText("Left to invest ¥500,000");
    // Not all placed (2026-12-15): the button looks dim and only explains when pressed.
    const early = aiko.getByRole("button", { name: "Allocate your whole fund to invest" });
    await expect(early).toHaveAttribute("aria-disabled", "true");
    // force: Playwright treats aria-disabled as "not clickable" and would wait
    // forever; a real tap goes through and gets the note.
    await early.click({ force: true });
    await expect(aiko.getByText("Fill the tanks first: ¥500,000 still to place.")).toBeVisible();
    await expect(aiko.getByRole("dialog", { name: "Term sheet" })).toHaveCount(0);
    await addSteps(aiko, "Folio", 10); // ¥500,000: fully allocated
    await addSteps(aiko, "WEARÉ", 1); // nothing left: the fader can't go up
    await expect(aiko.getByTestId("amount-weare")).toHaveText("¥0");
    // Invest brings up the term sheet (2026-12-11): her name and the split,
    // signed with a finger on the pad; signing saves.
    await aiko.getByRole("button", { name: "Invest", exact: true }).click();
    const sheet = aiko.getByRole("dialog", { name: "Term sheet" });
    await expect(sheet.getByTestId("sheet-investor")).toHaveText("Aiko");
    await expect(sheet.getByTestId("sheet-total")).toHaveText("¥1,300,000");
    await signSheet(aiko);
    await shot(aiko, "05-term-sheet");
    await expect(aiko.getByText(/Investments saved/)).toBeVisible();

    // One-tap reasons (2026-12-11): asked right after investing, optional;
    // organizers see the counts in /admin.
    const why = aiko.getByRole("dialog", { name: "Why did you back them?" });
    await expect(why).toBeVisible();
    const team = why.getByRole("group", { name: "Why CommuMate" }).getByRole("button", { name: "Team" });
    await team.click();
    await expect(team).toHaveAttribute("aria-pressed", "true");
    await shot(aiko, "05b-why");
    await why.getByRole("button", { name: "Done" }).click();
    await expect(why).toHaveCount(0); // only asked right after investing; no header link (2026-12-15)
    await expect(host.getByTestId("reasons-commumate")).toContainText("Team 1", LIVE);

    // Kenji sees how many people invested, never per-startup amounts.
    await expect(kenji.getByTestId("investor-count")).toHaveText("1 person has invested", PROGRESS);
    await expect(kenji.getByTestId("fund-total")).toHaveText("Left to invest ¥1,000,000");
    await addSteps(kenji, "CommuMate", 5); // ¥250,000
    await addSteps(kenji, "WEARÉ", 15); // ¥750,000
    await kenji.getByRole("button", { name: "Invest", exact: true }).click();
    await signSheet(kenji);
    await expect(kenji.getByText(/Investments saved/)).toBeVisible();
    await expect(aiko.getByTestId("investor-count")).toHaveText("2 people have invested", PROGRESS);
    await expect(aiko.getByText(/raised/)).toHaveCount(0);
    await shot(aiko, "06-investor-count");
  });

  await test.step("reveal quiz and investing results", async () => {
    await adminToggle(host, "Reveal quiz", "Hide quiz results");
    // The stamp office lights each cassette: green for 2/2, yellow-green for 1/2.
    // The Screener stamp stays: it was for answering everything.
    await aiko.goto("/guess");
    await expect(aiko.getByTestId("crate-status-weare")).toHaveText("1/2 right", LIVE);
    for (const startup of STARTUPS.filter((s) => s.id !== "weare")) {
      await expect(aiko.getByTestId(`crate-status-${startup.id}`)).toHaveText("2/2 right");
    }
    await expect(aiko.getByRole("img", { name: "Screener stamp" })).toBeVisible();
    await shot(aiko, "06b-guess-revealed");
    // Exit Day is the badge page's Results tab ("See results" links open it).
    await aiko.goto("/dashboard#results");
    await expect(aiko.getByRole("tab", { name: /Results/, selected: true })).toBeVisible();
    // Screening 9/10 (2 questions per startup) + recall 3/3 = 12 of 25 (5 per startup).
    await expect(aiko.getByTestId("quiz-score")).toHaveText(`${STARTUPS.length * 2 - 1 + 3}/${STARTUPS.length * 5}`, LIVE);
    await expect(aiko.getByText("The investment ranking is revealed after investing closes.")).toBeVisible();

    await adminToggle(host, "Close investing", "Open investing");
    await adminToggle(host, "Reveal investing", "Hide investing results");
    await expect(aiko.getByTestId("audience-award")).toHaveText("CommuMate", LIVE);

    // Stage: total first, then one startup per Space, lowest to highest.
    await expect(stageMode).toHaveAttribute("data-mode", "reveal", LIVE);
    await expect(stage.getByTestId("stage-deployed")).toHaveText("¥2,300,000", LIVE);
    for (let i = 0; i < STARTUPS.length; i++) await stage.keyboard.press("Space");
    await expect(stage.getByTestId("stage-audience-award")).toHaveText("CommuMate");
    await shot(stage, "stage-03-reveal");
    await shot(aiko, "07-results");
  });

  await test.step("form and reveal groups; links are built from validated values", async () => {
    // Groups, attendees and reset sit in the collapsed "Admin tools" section.
    await host.locator("summary", { hasText: "Admin tools" }).click();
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
  await expect(page.locator(".lp-chip-name", { hasText: "Nobody" })).toBeVisible();
});
