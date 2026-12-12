# CLAUDE.md: JVA Product Expo app

Instructions for every Claude session in this repo. Read all of it before changing anything.

## 1. Who you are working with

Most people asking you for changes here are **not programmers**. They "vibe code": they describe what they want, and you build it. Work like this:

1. **Plain English.** No unexplained jargon. If you must use a technical word, explain it in one short sentence the first time.
2. **Explain before you change.** In 2–4 sentences, say what you'll change and why, and how they will see the result. For anything in §4 "Never break", stop and ask first.
3. **Small steps.** One feature at a time. Don't refactor or "clean up" code nobody asked about.
4. **Prove it works.** Run the checks in §7 and show the real pass/fail lines. Never say "done" without them. If something fails, say so plainly.
5. **Ask before anything risky or outward-facing.** Never commit, push, deploy, delete data, run `supabase db reset`, or touch the **cloud** Supabase or Vercel project unless the person explicitly asks for it in this conversation.
6. **Protect secrets.** Never print values from `.env.local`. Never put `SUPABASE_SERVICE_ROLE_KEY` or `ADMIN_PASSWORD` in browser code, docs, logs or commits.
7. **Push back kindly when a request breaks the spec.** For example "show the quiz answers on the guess page", "add a login", or "let founders invest in themselves". Explain the trade-off and ask the project owner (komeno). Don't silently do it.
8. **Finish with a short summary:** what changed (file list), why, how it was verified, and the URL where they can see it (e.g. http://localhost:3000/invest).

If someone asks "how do I run / use / change X?", point them to `docs/GUIDE.md` (the plain-language guide) and help them step by step.

## 2. What the app is (spec)

A **phone-only web app** for JVA's one-day Product Expo (Tue 15 Dec 2026). 4 bootcamp startups pitch to 100–200 attendees (students, founders, investors). Everyone in the room plays an investor: screen the deals, listen to the pitches, invest, get a personal result. The event happens **once, live**, so reliability beats extra features. The current change brief is `docs/EXPO_CHANGES.md` (its §2 changes were approved by the owner on 2026-12-07).

Attendee journey (all on their phone, opened from a QR code; no install, no account):
Pages are named after the investor journey; the routes stay the same.
1. **Join the Fund** (`/register`): only while `registration_open` is on, and only with the **event code** (pre-filled from `/register?code=…`, the QR on the name cards and on stage). Then three short steps: name, role (student/investor, or the startup they pitch with, stored as founder), optional organization; interest sectors and optional goals; email (organizers only), optional LinkedIn/Instagram/one-line intro and the opt-in "Meet your match" switch.
2. **Launch pad** (`/launchpad`, nav: Home): the home screen after sign-up. A pixel-art rocket on its tower; each part is a door, from the bottom up: Invest, Badge (`/dashboard`), Screening, Pitch, Exit; the green hologram opens Timeline. A big, buff pixel General in green (beard, scarred eye) is not there at first: the first time the astronaut comes back out of a section, the camera pans to the bottom right, follows him marching in, holds while he shouts "Hey, you forgot something!", then pulls back (`generalEntrance`; `jva:general-in` in localStorage). From then on he stands right of the rocket, flexing and shouting until this phone has talked to him (`jva:general-talked`); tapping him walks the astronaut over and opens an RPG dialogue over the darkened pad (`src/components/launchpad/GeneralTalk.tsx`, `lp-talk` styles) that ends with a button to `/internships`. Tapping one walks the astronaut through the door and opens that page; coming back via Home, the astronaut steps out of the same door. A red LIVE badge on a sign marks a live phase (same rules as the tab bar dots). The scene is plain canvas code in `src/components/launchpad/scene.ts`; its styles are the `lp-` classes in `globals.css` (CSS modules don't work here: every `.css` file goes through the Tailwind loader).
   **Dashboard** (rocket: Badge, or "My badge"): a room inside the rocket. The page sits on the big screen of a dark pixel cockpit, lit only by that screen (which flickers now and then, dimming the room with it), with the astronaut seen from behind at the desk, typing and using the mouse. No tab bar here: a bobbing "Exit" arrow at the bottom goes back to the launch pad, and a bobbing "Scroll" arrow at the bottom of the screen shows while there is more page below (until it is scrolled). The room is canvas code in `src/components/cockpit/room.ts`; styles are the `ck-` classes in `globals.css`; the QR card is kept above the screen's scanlines and flicker so cameras can read it. Content: **Up next** (the timeline item happening now, as the organizers move it), **stamps** (6: Joined, Screener, Diligent, Perfect DD, Asked, Invested; `src/lib/stamps.ts`; tapping one opens a box under its row: how to earn it with a link to the right page, or what it was earned for; "Open now" marks a locked one that can be earned right now; all 6 = the **full badge**; plus the bonus stamp **Sharp Eye**, 8/8 right in Deal Screening, shown in its own row and never needed for the full badge), profile, status of each phase, a **QR card** (a QR code that opens `/card?id=<card_id>`, a public page with the attendee's name, role, intro, Instagram and LinkedIn; anyone can open it, registered or not; a registered scanner also gets 3 to 5 **questions to ask** that person, picked from their profile by `src/lib/questions.ts`, templates in `src/content/questions.ts`), **Meet your match** (opted-in attendees, most in common first) and the recommended internship (most sector overlap, with its booth).
3. **Deal Screening** (`/guess`, nav: Screening): for each startup, pick the true one-line description out of 3 (the 2 decoys are from the same field), then **"Guess the number"**: one number from its deck that the team shows on stage (`number` in `startups.ts`, approved 2026-12-11). 1 point per correct answer (max 8). Once Deal Screening closes, right answers also add a **screening bonus** to the personal fund (approved 2026-12-11, `docs/EXPO_CHANGES.md` §2 #12; `SCREENING_BONUS` in `constants.ts`, `src/lib/screening.ts`): 8/8 = +¥200,000 and the Sharp Eye stamp, 6–7 = +¥100,000, 4–5 = +¥50,000. Only the count is sent then, never which answers were right (that waits for `quiz_revealed`). It is a room in the rocket, the **stamp office** (first design PR #12, 2026-12-11; redrawn 2026-12-12 as a back view like the badge cockpit, the fuel bay and the comms deck: the astronaut seen from behind at a desk, no tab bar, its own Exit). Top to bottom: a stamp card on the wall ("x of 8 answered"), the wall screen, then his desk: a beige cassette reader in front of him (a door in its front with a window showing the loaded cassette's colour, a small LCD, EJECT and WRITE), and right of it a little upright holder where the four cassettes lie flat on top of each other, one per startup (asked for on 2026-12-12). Only their edges show: the plastic in the startup's colour and a paper label with just the startup's name (DOM text over the canvas; the status text is visually hidden but kept for screen readers and the `crate-status-*` test ids). In front of him a keyboard with a glowing backlight (he types a little between jobs). The desk is deliberately messy: a mug, spare cassettes and a cactus on the reader, sticky notes, a gauge and switches on the panel, the ink pad and stamp, a pencil cup, papers and crumpled balls, a trailing cable. The cassettes and labels are shaded to the room light. One startup at a time: tapping a cassette makes him eject the one in the reader and slide it back into its place, pull the tapped one out and punch it into the reader's door, and only once it is in (`onBed` from office.ts; until then the screen says "Reader waiting for the next cassette") does the screen show that startup's two questions as paper slips (real radio buttons: a fieldset named after the startup for the description, one named by the question for the number). Each tap saves (`submitGuess`); once both of a cassette's answers are saved he presses WRITE (the LCD fills with an amber bar) and an amber sticker lights on the cassette's left end. Once all 8 are saved he types it in on his keyboard (a burst of typing, then a hard press of Enter) and the **Screener** stamp appears on the card by itself (changed from a jetpack flight on 2026-12-12) ("Stamped on your badge"; played once, later visits show it stamped; a failed save never stamps). The rule is the badge page's (`hasScreenerStamp` in `src/lib/stamps.ts`), so both pages always agree. After `quiz_revealed` (`getQuizResults`, only called then) each cassette's sticker lights green (2/2 right), yellow-green (1/2 right) or grey (missed), and the right slips are tagged. The code still calls the cassettes crates (`crates`, `crate-status-*` test ids, `so-crate`). Canvas code in `src/components/stampoffice/office.ts` (two canvases: the room under the DOM, and everything that moves over it, which never takes taps); DOM overlay `StampOffice.tsx`; styles are the `so-` classes in `globals.css` (the HUD panel, bottom bar and Exit reuse the fuel bay's `fb-` classes). With reduced motion nothing moves.
4. **Pitch Meeting** (`/pitch`, nav: Pitch): shows who is on stage; attendees send questions ("Ask the Founder") while Q&A is open. It is a room in the rocket, the **comms deck** (2026-12-12; like the badge cockpit and the fuel bay: a dark pixel room lit only by its screens, no tab bar, the fuel bay's Exit at the bottom left): the astronaut at his desk sends questions to Command Center. Top to bottom: the HUD ("JVA · Comms deck", "Pitch Meeting") with an ON AIR sign (red and glowing while questions can be sent: `qa_open` and someone on stage; grey "Off air" otherwise), the wall screen with Command Center's live feed (a pixel officer in a headset, "On stage", the startup and its sectors; his caption says "Send us your question, astronaut.", after a send "Copy that. Message received.", while Q&A is closed "Stand by, astronaut."; nobody on stage: colour bars and "No pitch on stage right now."), the terminal on his desk (a red alert "Recall round open: {name}." with a link to `/guess` at its top while a round is open, and the room pulses red; "Ask the Founder", the box, the x/280 counter, "Send question"; or "Q&A is closed."), then the desk: a mixing desk (faders on the left, lit buttons and knobs on the right) with a small lit studio sign set into the desk's front panel under the microphone, like the ON AIR sign over a recording booth (green "Tap to type", which only focuses the text box: no recording, no microphone permission; red "Closed" while closed; the sign is the real button, the microphone on its stand at the far left above it can be tapped too), radio gear under the desk and the astronaut from behind (the cockpit's sprite) in an office chair on wheels, wearing headphones. Every few seconds he fiddles with something (slides two faders, presses a few buttons, nudges an ear cup, looks around); he types when you type, reaches for the mic when it is tapped and pumps his fist after a send. Unlike the other rooms the page **scrolls like a normal page**, so the phone keyboard can bring the box and Send into view: the canvas lies behind the whole page and is drawn around the DOM (screens marked `data-cd-screen`, red lights `data-cd-light`); the astronaut is on a second canvas above the page (`.cd-pilot`, never takes taps), so his hands go over the desk and its sign. The lit room is computed only when the layout or the lamps change; after that only LEDs, meters and his corner are redrawn. Canvas code in `src/components/comms/room.ts`, wrapper `CommsRoom.tsx`, the officer (SVG) in `art.tsx`; styles are the `cd-` classes in `globals.css`. With reduced motion nothing moves.
5. **Recall rounds** (on `/guess`'s wall screen): while a round is open the screen shows its three questions and a red warning light spins on the wall; the HUD's Recall button switches between the round (or, once rounds have closed, each round's result and the bonus so far) and the cassettes. After each pitch the admin opens that team's round (3 questions, about 60–90 s, an announcement pops up). Answers can change until the admin closes the round; closing reveals the answers and adds **bonus capital**: 3/3 = +¥200,000 ("Perfect Due Diligence"), 2/3 = +¥100,000, 1/3 = +¥50,000. Founders can't answer their own startup's round.
6. **Term Sheet** (`/invest`, nav: Invest): split your **personal fund** (¥1,000,000 + screening bonus + recall bonus of closed rounds, max ¥2,000,000) across startups (never your own). It is a room in the rocket, the **fuel bay** (like the badge cockpit, no tab bar, its own Exit): four glass tanks, one per startup, filling with that startup's colour of fuel, and the astronaut seen from behind at a console. Fund header ("¥1,300,000 · ¥1M + ¥100k screening + ¥200k due-diligence bonus · not real money"), "Left to invest" at the bottom. Tapping a tank opens its info card (tag, name; hook + 3 facts and a **Read the brief** button only once investing opens or is revealed; the amount in it, with −/+ buttons in ¥50,000 steps and "Fill the rest" while investing is open). Four faders side by side set the amounts in ¥50,000 steps too (drag, or arrow keys): fuel pours in from the top, and lowering opens a drain with a whirlpool. The big red Invest button beside them (the astronaut slaps it) works only when the whole fund is allocated (UI only: the server accepts ≤ budget); until then a line above the bar says how much is left to place. Pressing it brings up a paper **term sheet** (`src/components/fuelbay/TermSheet.tsx`: name, date, each startup's amount and % of the fund) to **sign with a finger** on a pixel pad (any stroke counts; "Write my name" signs with the name for anyone who can't draw); **Sign & invest** saves, a red SIGNED stamp lands, and after ~2 s the bay is back. The signature stays on the phone (localStorage `jva:signature:<epoch>`), is never sent to the server, and is filled in again when they re-sign. Right after investing, an optional **"Why did you back them?"** card asks one reason per startup backed (Team / Market / Product / Traction / Impact, `src/content/reasons.ts`; one tap saves via `setInvestReason`, tap again to clear; reopen from the header link). Stored in the private `investment_reasons` table (approved 2026-12-11, `docs/EXPO_CHANGES.md` §2 #9); only organizers see the counts, in `/admin`. The **investment brief** (approved 2026-12-11, `docs/EXPO_CHANGES.md` §2 #10) is a paper sheet (`src/components/fuelbay/BriefSheet.tsx`) with the same 7 lines for every startup: Problem, Solution, Customer, Evidence, Ask, Next milestone, Open question. The text is server-only (`src/content/briefs.server.ts`) and `getBriefs` sends it only when `briefsAvailable()` (`src/lib/brief.ts`): guessing closed and investing open or revealed. Canvas code in `src/components/fuelbay/bay.ts`, DOM overlay `FuelBay.tsx`, styles are the `fb-` classes in `globals.css`. While investing is open, phones see only **"N people have invested"**, never per-startup amounts.
7. **Exit Day** (`/results`, nav: Exit): score = Deal Screening + recall (max 8 + 12 = 20), rank and leaderboard (the top scorer is the **Top Deal Screener**); investment ranking and the **Audience Award** (the most-funded startup). After the investing reveal, **Your Expo Wrapped** (`Wrapped.tsx`, facts from `getMyWrap` + `src/lib/wrap.ts`): a "Play your Wrapped" button opens full-screen stories (`WrappedStory.tsx`, `ws-` styles: bars that fill and move on, tap right/left, hold to pause) with your **investor type** (The Sniper / The Index Fund / The Strategist, from how you split your fund, plus the reason you tapped most), comparisons with the room, your **stamps** (gold with confetti for the full badge, "only N% of the room") and your rank; the same cards swipe on the page, and it ends in a story-sized share image. Every number is about the attendee or an aggregate of the room, never another person.
8. **Group** (`/group`): a colored networking group (about 20 people each). **Not in the menu**: groups are not used on the night, but the code and route stay.
9. **Timeline** and **Team** pages; **announcements** pop up on every phone. Timeline (2026-12-11) is the green hologram beside the rocket, seen up close: a see-through green-and-white panel (scanlines, a flicker now and then) beamed up by a projector, with only the launch pad's red sky (`redSky.ts`), twinkling stars and moon (`timeline/stars.ts`) behind it (no rocket, tower or ground). No tab bar: the same Exit as the fuel bay (`fb-exit`), bottom left. Each item is a different pixel planet (`src/components/timeline/planets.tsx`) on the rocket's trajectory, a dotted path swinging from planet to planet; a hologram rocket (`TimelineFlight`) flies along it nose first (CSS `offset-path`) to the item happening now (parked at the top before the event), the path behind it turns solid, the planets it passes light up, and the list scrolls the current item into view. Styles are the `tl-` (room) and `tlf-` (flight) classes in `globals.css`. Where the evening is comes from the organizers, not the clock: `event_state.timeline_now` (null = not started, `TIMELINE.length` = over), moved by the Host remote or by hand in `/admin` (approved 2026-12-11); position logic is `upNextLive()` / `flightLive()` in `src/lib/upnext.ts`. `/timeline?at=19:30` previews it by the clock at that time on event day (rehearsals).
10. **Internship Board** (`/internships`, opened by talking to the General on the launch pad and from the dashboard's internship card): "Intern Decode", a 1-minute quiz (10 statements, 7-point agree/disagree) that gives one of 7 intern types on a flip card with a startup match, then links out to the JVA Internship Board (`INTERNSHIP_BOARD_URL`). Browser only: no server action, no registration needed, nothing is sent anywhere; the result is kept in localStorage (`jva:intern-type`). Content in `src/content/interntype.ts`, scoring in `src/lib/interntype.ts`.

**Stage** (`/stage`, F5): a 16:9 projector page for the organizers' laptop, **admin login required**, read-only (it calls no action). It picks its screen from `event_state` (`stageMode()` in `src/lib/stage.ts`): Join (QR to `/register?code=…`, the code, counts by role) → Now pitching → Recall round (60 s countdown) → Recall results (correct answers, "% got it right") → Investing (10:00 timer on key **T**, investor count + total deployed) → Investing closed → Reveal (MC presses **Space/→** to reveal startups from lowest to highest; the last is the Audience Award). Keys: **H** hide numbers, **←** back, **F** fullscreen.

The **admin** (`/admin`, password) controls everything by hand. The **Host remote** at the top (`src/lib/remote.ts`, `HostRemote.tsx`) walks the run of show: ▶ runs the next step through the same admin actions, ◀ undoes the last one (never a recall round); its position is read from `event_state`, nothing stored. Steps that start a part of the evening (doors, opening, first pitch, Term Sheet, investing closed, results) also move the phones' timeline to the item with that `cue` (`src/content/timeline.ts`). The page, top to bottom: counts and whether the event code is set; Host remote; **Timeline on phones** (tap the item happening now, "Not started", "End"); announcement; "From the room" (questions, why they invested); "Manual switches" (phases with plain names, the pitch on stage, recall rounds); and a collapsed **Admin tools** (attendees with delete, groups, reset). What it can do: open/close each phase (registration included), open/close each recall round, see whether the event code is set (the code itself is only on `/stage`), set the current pitch, send announcements, see questions, see "Why they invested" (reason counts per startup, for the founders; counts only people who still have money in that startup), delete fake attendees, form/reveal groups, and run a guarded reset.

## 3. How it works (architecture)

```mermaid
flowchart LR
  subgraph Phone["Attendee phone (browser)"]
    UI["Next.js pages"]
    LS[("localStorage:<br/>device_token")]
  end
  subgraph Server["Next.js server (Vercel in prod, Docker locally)"]
    SA["Server actions<br/>src/actions/*<br/>(all rule checks)"]
  end
  subgraph Supabase["Supabase (Postgres)"]
    ST[("event_state row +<br/>public views: investing_progress,<br/>investment_totals, recall_question_stats<br/>anon can READ")]
    DB[("all other tables<br/>no anon access")]
    FN["SQL functions<br/>replace_investments etc."]
  end
  UI -- "every write: register / guess / invest / ask / admin" --> SA
  SA -- "service-role key" --> DB
  SA --> FN
  UI -- "poll every 3s (5s for the investor count),<br/>only while the tab is visible" --> ST
```

- **Identity:** no login. Registration returns a secret `device_token` (uuid) stored in the phone's localStorage. Every action sends it, and the server looks the attendee up by it. Another browser means a new profile (accepted). There is no recovery.
- **Writes** only happen in server actions, which hold the secret service-role key. The browser never writes to the database.
- **Live reads** (phase flags, current pitch, announcement) all sit in **one row** (`event_state`). Phones poll it straight from Supabase with the public anon key: no WebSockets (Supabase free tier caps Realtime at 200 connections) and no Vercel requests.
- **Investing** runs inside one SQL function (`replace_investments`) that locks the attendee row, re-checks that investing is open, validates the input, then replaces the allocations. Two tabs submitting at once queue up instead of colliding.
- **Quiz answers** live in `src/content/answers.server.ts` (`import "server-only"`), so they can't reach the browser before the reveal.
- **Recall rounds** (F3): `event_state.recall_round` (open round) and `recall_closed` (closed rounds, final). `open_recall_round()` / `close_recall_round()` lock the state row. A round's answer key enters the database (`recall_key`) only when it closes, which feeds the anon view `recall_question_stats` (% right per question, closed rounds only). The personal budget is computed in `src/actions/invest.ts` from `recall_answers` and passed to `replace_investments` as `p_budget`.

Stack: Next.js **16.4** (App Router, TypeScript, Tailwind v4, **Cache Components on**), `@supabase/supabase-js`, Supabase CLI local stack, Vitest, Playwright, Docker (`node:22-alpine`). Production target: Vercel Hobby + Supabase Free (Tokyo region).

## 4. Never break (security and fairness rules)

Each rule has a test. If a change makes one of these tests fail, the change is wrong, not the test.

| Rule | Where it lives | Guarded by |
|---|---|---|
| RLS **and** revoked grants on every table. The anon key may only SELECT `event_state` and the aggregate views: `investing_progress` (investor count + total yen, no per-startup data), `investment_totals` (rows only after `investing_revealed`), `recall_question_stats` (closed rounds only) and `attendee_counts` (counts by role). No personal data in any of them. | `supabase/migrations/` | `src/lib/security.db.test.ts` |
| SQL functions: `set search_path = ''`, `revoke execute … from public, anon, authenticated`, `grant execute … to service_role`. | migrations | security tests |
| The service-role key and the admin password are used only in server code (`import "server-only"` files). | `src/lib/supabase/server.ts`, `src/lib/admin-auth.ts` | build fails if imported by client code |
| Registration is refused unless `registration_open` is on **and** the event code matches `EVENT_CODE` (server-only env var, case-insensitive, never `NEXT_PUBLIC_`). The code itself is only ever sent to the admin-authenticated `/stage` page (the admin panel only says whether it is set). | `src/actions/attendee.ts`, `src/lib/event-code.server.ts` | `actions.db.test.ts` (F2), e2e |
| Every attendee action looks the attendee up by `device_token` and returns `UNKNOWN_ATTENDEE` if not found. The client then clears the token and goes to `/register?reason=stale`. | `src/lib/attendee.server.ts`, `src/lib/identity.ts` | `actions.db.test.ts`, e2e |
| **Every admin action** calls `isAdmin()` itself. Server actions are public POST endpoints, so hiding the admin UI is not protection. | `src/actions/admin.ts` | "every admin action is rejected without the cookie" |
| Phase rules are checked on the server: guess only while `guessing_open`, invest only while `investing_open`, questions only while `qa_open`, recall answers only while `recall_round` = that question's startup. | `src/actions/*` (+ inside `replace_investments`) | `actions.db.test.ts` |
| Investing: total ≤ the **personal budget** (¥1,000,000 + the screening bonus once Deal Screening is closed + bonus of closed recall rounds), computed on the server and passed as `p_budget`; Deal Screening and investing are never open together (`setPhase`), so the budget can't change while investing; no self-investing; integers ≥ 0; the lock + re-check stays inside one transaction. |
| Recall rounds: one open at a time; closed is final (its answers are out); founders can't answer their own round; investing can't open while a round is open, and a round can't open while investing is open. | `open_recall_round`, `close_recall_round`, `src/actions/recall.ts`, `setPhase` | `actions.db.test.ts` "recall rounds (F3)", `security.db.test.ts` | `replace_investments` + `src/actions/invest.ts` | security + action tests, `npm run load-test` |
| Deal Screening answers are never sent before `quiz_revealed`; a recall round's answers are never sent (or stored in the DB) before that round is closed; the ranking is never sent before `investing_revealed`. The one exception (approved 2026-12-11): the **investment briefs** say what each startup does and answer some recall questions, so they are server-only and sent only once guessing is closed and investing is open or revealed (recall rounds can't be open then). A second one (approved 2026-12-11): once Deal Screening is closed, an attendee gets **how many** of their own screening answers were right (for the screening bonus and Sharp Eye), never which ones. | `src/actions/guess.ts`, `recall.ts`, `invest.ts` (`getBriefs`), `src/lib/recall.server.ts` (`closedRecallKey`), `src/lib/brief.ts` (`briefsAvailable`), `src/content/briefs.server.ts`, `src/lib/screening.server.ts` (`myScreening`), the views | "results before the reveal…", "recall rounds (F3)", "investment briefs (2026-12-11)", "Deal Screening bonus (2026-12-11)", `brief.test.ts`, `screening.test.ts` |
| Responses contain only public fields: **never** `device_token` (and no other attendee's id on attendee pages). | all actions | "payloads never contain device tokens" |
| Investment reasons: one per backed startup, only while `investing_open`, only for a startup the attendee has money in, never their own. The admin overview sends counts only (no names or ids), and a reason counts only while its author's money is still in that startup. | `setInvestReason` in `src/actions/invest.ts`, `src/lib/reasons.ts`, table `investment_reasons` | `actions.db.test.ts` "investment reasons", `security.db.test.ts` |
| QR cards: `card_id` is a separate random id, never the device token or row id. The card page shows only public fields (no email, ids or tokens). Its "Questions to ask" list (`getCardQuestions`) is for **registered** scanners only and sends only the question text, never the sectors/goals it was built from. | `0003_contact_cards.sql`, `getCard` + `getCardQuestions` in `src/actions/attendee.ts`, `src/lib/questions.ts` | "QR contact cards" tests |
| Social links are built from validated values: Instagram is stored as a handle (`^[A-Za-z0-9._]{1,30}$`); LinkedIn must be `https://` on `linkedin.com` or a `*.linkedin.com` subdomain. | `src/lib/validation.ts` | `validation.test.ts` |
| Groups: re-forming is refused once `groups_revealed`; revealing is one-way (only a reset clears it). Late registrants are auto-placed in a least-full group. | `assign_groups`, `src/actions/admin.ts`, `src/lib/grouping.ts` | `grouping.test.ts`, action tests |

## 5. Decisions already made (ask the owner before revisiting)

- Phones, plus **one admin-only projector page** `/stage` (F5, replaces D7). It is read-only and the only page that shows the event code.
- **No login and no recovery code.** Identity = device token in localStorage (D17).
- **Polling, not Supabase Realtime** (200-connection cap on the free tier).
- **No offline mode.** Venue wifi is provided; failures show a plain "retry" message.
- Rules live in **TypeScript server actions** (approach B), not in browser-callable database functions.
- **No live per-startup demand** (F4, replaces D14/D20): while investing is open, phones only see how many people have invested (`investing_progress` view, polled every 5 s). Per-startup totals (`investment_totals`) appear only after `investing_revealed`, so the reveal on stage is a surprise.
- Admin can delete attendees; registration is capped at `MAX_ATTENDEES` (D18). The Audience Award is not tamper-proof without logins (accepted).
- Cut from scope: logo game, missing-letter game, team Google Form, pitch slides.
- English only. Content lives in code files (`src/content/`), not in an admin editor.

Accepted limitations: two registrations racing exactly at `MAX_ATTENDEES` can overshoot by 1. A profile made in the LINE/Instagram in-app browser is lost if the person switches to Safari (the register page shows a hint).

## 6. Project map

```
src/content/          ← event content (startups, answers, briefs, internships, sectors, starters, timeline, team, reasons)
src/app/              ← pages: register, launchpad (rocket home), dashboard, guess, pitch, invest, results, group, card (QR contact card), internships (intern-type quiz), timeline, team, admin, stage (projector)
src/actions/          ← server actions (attendee, guess, recall, invest, qa, admin): ALL rule checks
src/lib/              ← helpers
  scoring.ts grouping.ts matching.ts validation.ts recall.ts stage.ts remote.ts upnext.ts wrap.ts reasons.ts brief.ts stamps.ts screening.ts ← pure logic, unit-tested
  attendee.server.ts admin-auth.ts event-code.server.ts recall.server.ts screening.server.ts supabase/server.ts ← server-only
  identity.ts storage.ts useEventState.tsx supabase/browser.ts ← browser side (token, polling)
  supabase/database.types.ts                          ← GENERATED from the DB; don't edit by hand
  types.ts constants.ts                               ← result/error types, BUDGET, poll intervals
src/components/       ← launchpad/scene.ts (the rocket canvas: doors light up per phase, lifts off at the investing reveal), AnnouncementOverlay, BottomNav, ConnectionBanner, fuelbay/ (the Term Sheet room: bay.ts canvas + FuelBay.tsx + TermSheet.tsx, the sheet to sign, + BriefSheet.tsx, the investment brief), stampoffice/ (the Deal Screening room: office.ts canvas + StampOffice.tsx), comms/ (the Pitch Meeting room: room.ts canvas + CommsRoom.tsx + art.tsx, the officer), cockpit/ (badge room; pixel.ts shared with the fuel bay and the stamp office), FuelRocket (old Term Sheet gauge, unused), MyQrCard, MeetYourMatch,
                        PageTopBar (‹ Rocket · JVA logo · section chip), PixelAstronaut, TimelineFlight (the /timeline rocket and trajectory) + timeline/planets.tsx (its pixel planets), UpNext + Stamps (dashboard), Wrapped + WrappedStory (Exit Day facts, stories + share image),
                        QrCode (the only QR drawer, uqr: attendee cards + /stage), ui.tsx (Page, Card, Notice…)
                        Look = "pixel edition" of the launch pad: pixel frames (--px-* 9-slice SVGs) on .panel/.btn-cta/.btn-ghost/.px-field/.px-choice,
                        Pixelify Sans titles + Silkscreen labels (loaded in layout.tsx), Satoshi body; all in src/app/globals.css.
                        Inside <Page> (.app-page) every rounded-* corner is squared by one unlayered rule.
supabase/migrations/  ← database schema, applied in file-name order: 0001_init, 0002_profile_details, 0003_contact_cards,
                        then the timestamped F2–F5 files (2026…_f2_registration.sql …). New files: `supabase migration new` (timestamp sorts last)
e2e/                  ← Playwright end-to-end test (the whole event flow)
scripts/load-test.mts ← 200 simulated phones
```

## 7. Checks: run these before saying "done"

Start the stack first (once per session): `supabase start`, then `docker compose up -d`. The app runs at http://localhost:3000 and Supabase Studio (a database viewer) at http://localhost:54323.

| Command | What it proves | Needs the stack? |
|---|---|---|
| `npm run typecheck` | TypeScript types are consistent (runs `next typegen` first) | no |
| `npm run lint` | code style / React rules | no |
| `npm test` | pure logic (scoring, grouping, matching, validation) | no |
| `npm run test:db` | server actions + SQL security rules | yes (**wipes local data**) |
| `npm run test:e2e` | the whole event in real browsers | yes (**wipes local data**) |
| `npm run build` | production build (enforces the Cache Components rules) | no |
| `npm run load-test` | 200 phones polling + investing at once | yes (**wipes local data**) |

Always run typecheck, lint, test, test:db and build. Also run test:e2e when you change pages or flows, and load-test when you change polling, investing or SQL. Check real exit codes: `cmd | tail` hides failures. In zsh, use `${pipestatus[1]}`.

The db/e2e/load tests refuse to run unless Supabase is on localhost. Never weaken that guard.

**CI:** `.github/workflows/checks.yml` runs all seven checks on every push and pull request (GitHub Actions, Node 22). It starts its own Supabase stack inside the runner and serves the production build on localhost:3000, so the guard above still holds and no secrets or cloud projects are involved. A red check on a PR means one of the commands above failed: open the run and read the failing step.

## 8. Recipes for common changes

**Change event content** (the most common job). Edit files in `src/content/`:
- `startups.ts`: exactly 4 startups, each with `color` (hex), `tag`, `hook`, exactly 3 `facts`, `quizOptions` (one true description + 2 decoys from the same field), a `number` question (`{ id: "<startup>-n", lens, question, options }`, "Guess the number") and exactly 3 `recall` questions (`{ id, question, options: [a, b, c] }`). Everything here ships to the browser: never put an answer in it, and don't restate the true screening description in `hook`/`facts`.
- `answers.server.ts`: `ANSWERS` = the index of the true screening option per startup; `NUMBER_ANSWERS` = the index of the right option per number question id; `RECALL_ANSWERS` = the index of the correct option per recall question id (**0 = first, 1 = second, 2 = third**). TypeScript fails if a startup or a recall question is missing here.
- `briefs.server.ts`: the 7-line investment brief per startup (TypeScript fails if one is missing). It says what the startup does, so it stays server-only; phones get it from `getBriefs` once investing opens.
- `internships.ts`: set `booth` for companies with a booth at the expo (shown on the dashboard).
- `timeline.ts`, `team.ts`, `sectors.ts`, `starters.ts` (every sector needs starters; tsc enforces it).
- Then run `npm run typecheck && npm test`.

**Add or change a database column/table/function**
1. Create a **new** migration file. Never edit `0001_init.sql` once it has been applied to the cloud project: `supabase migration new <short_name>`.
2. New table: `enable row level security`, `revoke all … from anon, authenticated`. Grant anon SELECT only if the data is safe to be public, and add a test for it in `security.db.test.ts`.
3. New function: `set search_path = ''`, revoke execute from `public, anon, authenticated`, grant to `service_role`.
4. If it is per-event data or a phase flag, update `reset_event()` too (`create or replace function`).
5. Apply locally: `supabase db reset` (wipes local data, so ask first).
6. Regenerate types: `supabase gen types typescript > src/lib/supabase/database.types.ts && npx oxfmt src/lib/supabase/database.types.ts`

**Add a phase flag** (e.g. a new game round): add a column to `event_state` (as above) → add it to `PHASE_FLAGS` in `src/actions/admin.ts` and `PHASES` in `src/app/admin/AdminPanel.tsx` → read it with `useEventState()` on the page → **check it in the server action**.

**Add a server action** (in `src/actions/*.ts`, under `"use server"`; files may only export async functions and types):
```ts
export async function doThing(token: string, input: string): Promise<ActionResult> {
  return guarded(async () => {
    const me = await findAttendee(token);
    if (!me) return fail("UNKNOWN_ATTENDEE");
    const state = await getEventState();
    if (!state.some_flag) return fail("SOME_CLOSED"); // add the code + message in src/lib/types.ts
    // validate input, then write with serviceClient(); return only public fields
    return ok(null);
  });
}
```
Add a test in `src/actions/actions.db.test.ts`. Admin actions start with `if (!(await isAdmin())) return fail("UNAUTHORIZED");`.

**Add a page:** `src/app/<name>/page.tsx` with `"use client"`, the `Page`/`Card`/`Notice` parts from `src/components/ui.tsx`, data from `useAttendeeQuery(action)`, and the live state from `useEventState()`. Add it to `BottomNav` only if needed (the nav is already 6 items on a phone screen).

## 9. Gotchas (learned the hard way)

- **Next.js 16.4 is newer than your training data.** Read `node_modules/next/dist/docs/` before using an unfamiliar Next API.
- **Cache Components:** a server component that reads `cookies()`/`headers()`/search params must sit inside `<Suspense>` (see `src/app/admin/page.tsx`); `useSearchParams()` too (see `register/page.tsx`). `npm run build` catches violations.
- **Server actions run one at a time per browser.** Never poll through an action; polling reads Supabase directly (`browserClient()`).
- **Hidden routes stay in the page.** Cache Components keeps visited pages mounted with `display:none`. In Playwright, use `getByRole(...)` and anchored text; plain `getByText` can match the hidden page. Next also renders an empty `role="alert"` route announcer, so filter alerts by text.
- **Changing `EVENT_CODE` (or any `.env.local` value):** `next dev` reloads it by itself, but a server started with `next start` (a production build, a preview server) reads `.env.local` only when it starts. Restart it, or it keeps expecting the old code and registration fails with "That event code doesn't match" (happened on 2026-12-10). On Vercel: change the env var, then redeploy. Name cards and QR links printed with the old code stop working.
- **Docker:** inside the app container, `localhost` is the container itself. Server code uses `SUPABASE_URL_SERVER=http://host.docker.internal:54321`; tests on the Mac use `localhost`. After adding an npm package: `npm install <pkg>` and then `docker compose up -d --build -V` (`-V` renews the container's node_modules volume).
- **Flaky DNS for image registries** ("no such host"): just retry.
- PostgREST returns at most 1000 rows per request. Use `selectAll()` from `attendee.server.ts` for big tables.
- The local Kong gateway allows 512 connections, so the load test caps its burst on purpose.
- The admin panel hides the announcement pop-up on `/admin` on purpose (it covered the controls).
- **Pixelify Sans draws "fi" as one broken glyph** ("filed" read "Aled"). The stamp office turns ligatures off with `font-feature-settings` in a rule at the very end of `globals.css`: every `font:` shorthand resets `font-variant-ligatures` and `font-feature-settings`, so setting either on a parent does nothing.
- **CSS `animation` shorthand without a name compiles to `animation: none`** (the dots on the stamp office scanner never blinked). Give the duration, timing and repeat as longhands (`animation-duration` …) when the name is set in another rule.
- **Rooms use `overflow: clip`, not just `hidden`**: the bottom bar's backdrop (`.fb-bar::before`) is wider than the screen, and an `overflow: hidden` room can still be scrolled sideways by the browser when a control inside gets focus (seen in the stamp office: the whole room slid 13px left after ticking a slip).

## 10. Status and next steps

- **Done (2026-11-22):** build steps 1–9: scaffold, migration, all pages and actions, unit/DB/e2e tests, load test. Content in `src/content/` is still **placeholder**.
- **Next:** step 10, deploy to Vercel. Create the Supabase project in `ap-northeast-1` (Tokyo), push the migrations, set the env vars on Vercel, pin functions with `vercel.json` `"regions": ["hnd1"]`, make the QR code, then run one short check against the cloud project. Step 11 (optional practice/backup): `Dockerfile.prod` (standalone build) + a free VM with Caddy, pointing at the same cloud Supabase.
- **Needed from organizers** (deadline Thu 10 Dec, see `docs/EXPO_CHANGES.md` §5): per team name, color, tag, hook, 3 facts, 1 true + 2 decoy descriptions, 3 recall questions with answers; the internship/booth list and the team. Synced from the expo site on 2026-12-10: the 4 startups (names, members, what they do), the timeline and the booths. Still drafts: each startup's color, tag, hook, facts and decoys (teams to confirm), the recall questions (to rewrite from the final decks, due Sat 12 Dec) and the internship roles. `team.ts` is still placeholder.
- **Event-day checklist:** the day before, check the Supabase project isn't paused (the free tier pauses after 7 idle days), run the guarded reset in `/admin`, and test registration on a real phone, including opening the QR from LINE/Instagram.
