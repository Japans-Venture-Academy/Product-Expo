# Product Expo: change brief (v1, 2026-12-07)

Written by Tuan (JVA Lab) for whoever builds next, human or Claude.
Event: **Tue 15 Dec 2026**. Code freeze: **Sat 12 Dec**. Dry run: **Sun 13 Dec**.

---

## 0. Read this first (for Claude)

- Follow `CLAUDE.md` exactly: one feature at a time, explain before changing, run the §7 checks after each feature, never commit / push / deploy unless the person asks.
- Several items below change decisions recorded in `CLAUDE.md` §4–§5. They are listed in **§2 with an approval box**. If a feature depends on a box that is not ticked, stop and ask; don't build it.
- Build in the order of §3. Stop after each feature (F1, F2, …) and report the check results.
- After each feature, update `CLAUDE.md` (spec, "Never break" table, decisions) and `docs/GUIDE.md` §4 (admin steps) so the docs match the code.
- Use new migration files (`supabase migration new …`). Don't edit `0001_init.sql`. Every new per-event column/table must be cleared by `reset_event()`.

---

## 1. Event facts

- **When / where:** Tue 15 Dec 2026, 18:45–21:00 JST, Sakura Deeptech Shibuya. English. Registration via Luma. Expect 100–200 attendees.
- **4 teams** (not 5). Each: 3-minute pitch + 5 minutes of Q&A.
- **Goal of the app:** everyone in the room plays an investor. They screen the deals, listen to the pitches, earn extra capital by paying attention, invest, and get a personal result at the end.

**Schedule** (put this in `src/content/timeline.ts`):

| Time | Block | What the app does |
|---|---|---|
| 18:45–19:00 | Doors open: check in at reception, find a seat | Register (event code) → Deal Screening quiz |
| 19:00–19:15 | Opening | Deal Screening still open. MC explains the game and the prizes |
| 19:15–20:00 | Startup pitches (4 teams) | Now pitching + Q&A. **A recall round after each team** (3 questions, about 60–90 s) |
| 20:00–20:10 | Invest in startups | Term Sheet: invest your fund (¥1M + bonus) |
| 20:10–20:50 | Networking & startup booths | Quiz results revealed; internship pick → visit the booth |
| 20:50–21:00 | Results & closing | Stage reveal → Audience Award → Investor Report on phones → lucky draw → judges' award → group photo |

---

## 2. Spec changes that need the owner's (komeno) OK

Approved by the owner (komeno) on 2026-12-07, relayed by Tuan.

| # | Change | Replaces (CLAUDE.md) | OK? |
|---|---|---|---|
| 1 | 4 startups instead of 5 | "exactly 5 startups" | [x] |
| 2 | Registering needs an **event code**, plus a `registration_open` phase flag | open registration | [x] |
| 3 | **Recall rounds**: each round's correct answers are revealed **when that round closes** (Deal Screening answers still stay hidden until `quiz_revealed`) | "correct answers never sent before quiz_revealed" | [x] |
| 4 | **Personal investing budget** = ¥1,000,000 + recall bonus | fixed `BUDGET` for everyone | [x] |
| 5 | While investing is open, phones and stage show **only how many people have invested**. Per-startup totals appear only after `investing_revealed` | live demand bars (D14, D18, D20) | [x] |
| 6 | A **`/stage` projector page** (admin-only) | D7 "no projector page" | [x] |
| 7 | New anon-readable **aggregate** views (counts and percentages only, no personal data) | "anon may only SELECT event_state and investment_totals" | [x] |
| 8 | The lucky-draw winner's display name is stored in `event_state` (public on purpose: it is read out on stage) | none | [x] |
| 11 | **Timeline follows the organizers** (2026-12-11, asked for by the organizers): the phones' timeline (Badge "Up next", the Timeline rocket) shows what the admin says is happening, not the clock. New column `event_state.timeline_now` (not personal data; anon could already read that row); the Host remote moves it, and `/admin` can set it by hand. Also: the admin page is reordered (remote, timeline, announcement, from the room, manual switches, collapsed admin tools); stamps explain how to earn them; Exit Day Wrapped plays as stories with an investor type and the full badge | migration `…_timeline_now.sql` | [x] |
| 10 | **Investment brief + "Guess the number"** (2026-12-11, approved by komeno): every startup gets the same 7-line brief (Problem, Solution, Customer, Evidence, Ask, Next milestone, Open question) on a paper sheet from its tank card in the Term Sheet. The briefs say what each startup does, so they stay on the server (`briefs.server.ts`) and are sent only once guessing is closed and investing is open or revealed. Deal Screening adds one "Guess the number" question per startup (a number from its deck, shown on stage), with description decoys from the same field; max score 8 + 12 = 20. One recall question per startup now comes from the deck (it replaces team size; Aeruba: team name) | none | [x] |
| 12 | **Deal Screening bonus + Sharp Eye** (2026-12-11, approved by komeno): once Deal Screening closes, right screening answers add to the personal fund: 8/8 = +¥200,000, 6–7 = +¥100,000, 4–5 = +¥50,000 (max fund ¥2,000,000). 8/8 also earns **Sharp Eye**, a bonus stamp that is not needed for the full badge. Phones get only **how many** of their answers were right (never which) once screening closes; the answers themselves still wait for `quiz_revealed`. Deal Screening and investing can't be open at the same time, so the fund can't change while investing | "Deal Screening answers never sent before quiz_revealed" (only the count is sent early); "personal budget = ¥1M + recall bonus" | [x] |
| 9 | **One-tap investment reasons** (2026-12-11): after investing, each attendee may tag every startup they backed with one reason (Team / Market / Product / Traction / Impact). New private table `investment_reasons`; organizers see counts only in `/admin`, to share with the founders after the event | none | [x] |

---

## 3. Features, in build order

Estimates assume Claude Code doing the work, including tests. Total is about 25 h, so it needs two people: **Dev A** takes F2, F3 and F7 (server side), **Dev B** takes F4, F5 and F6 (screens). F1 comes first. F4 needs F3's budget.

**Cut line if behind on Fri 11 Dec:** drop F8, then F6, then F7. F1–F5 must ship.

### F1. Content and wording (~2 h) · needs approval 1

- **4 startups.** Update `startups.ts`, `answers.server.ts` and `startups.test.ts` (expects 4), plus every "5" in the copy and docs.
- **New fields on each startup** (all shipped to the browser, so no answers here):
  - `color` (hex)
  - `tag` (sector)
  - `hook` (one line, e.g. "Saved by a billionaire")
  - `facts` (exactly 3 short bullets)
  - `recall` (exactly 3 questions: `{ id, question, options: [a, b, c] }`)
- **Answers:** correct recall answers go in `answers.server.ts` as `RECALL_ANSWERS[questionId] = index`. Make TypeScript fail if a question has no answer.
- **Timeline:** real schedule from §1. Mark internship booths in `internships.ts` ("visit their booth 20:10–20:50").
- **Investor-journey wording.** Keep every route the same; change only titles and nav labels:
  - Register → **"Join the Fund"**
  - `/guess` → **"Deal Screening"** (nav: *Screening*)
  - `/pitch` → **"Pitch Meeting"**; the Q&A box is "Ask the Founder"
  - `/invest` → **"Term Sheet"** (nav: *Invest*)
  - `/results` → **"Exit Day"** (nav: *Exit*)
- **Hide "Group"** from `BottomNav`. Groups are not used on the night; keep the code.
- Content stays placeholder until the teams send theirs (§5). Make the placeholders look realistic.

### F2. Event code at registration (~1.5 h) · needs approval 2

- **Server-only env var `EVENT_CODE`**, compared case-insensitively in the register action. Wrong or missing code → `INVALID_EVENT_CODE` with a friendly message.
- **New phase flag `registration_open`.** Register is refused when it's off. Add it to `PHASE_FLAGS` and the admin panel.
- **`/register?code=XXXX` pre-fills the code.** The QR on the name cards and on the stage uses this URL.
- **Never expose the code** to a browser that hasn't proved it is admin (see F5).
- **Tests:** wrong code rejected, right code accepted, flag off → rejected.

### F3. Recall rounds and bonus capital (~8 h) · needs approvals 3, 4, 7. This is the core feature.

**Data (new migration):**
- **Table `recall_answers`:** `(attendee_id uuid → attendees on delete cascade, question_id text, option_index smallint 0–2, updated_at)`, primary key `(attendee_id, question_id)`. RLS on, grants revoked (recipe §8).
- **`event_state` columns:**
  - `recall_round text null`: the startup id whose round is open.
  - `recall_closed text[] not null default '{}'`: rounds that are finished and revealed.
  - Both reset by `reset_event()`.
- **View `recall_question_stats`** (anon SELECT): for **closed rounds only**, per question: the correct option and the % of answerers who got it right. No per-person data.

**Rules (server actions):**
- **`submitRecallAnswer(token, questionId, optionIndex)`**
  - Allowed only while `recall_round` = that question's startup. People can change an answer until the round closes.
  - **A founder can't answer their own startup's round.**
- **`openRecallRound(startupId)`** (admin)
  - Only if no round is open and that startup's round isn't in `recall_closed` already. Closed is final, because its answers are out.
- **`closeRecallRound()`** (admin): appends the round to `recall_closed` and sets `recall_round` to null.
- **Investing can't open while a recall round is open.** Reject in `setPhase`.
- **`getMyRecallResults(token)`:** for each closed round, return my answers, the correct answers, my score and my bonus. **Never return correct answers for a round that isn't closed.**

**Bonus capital** (`RECALL_BONUS` in `constants.ts`):

| Correct in a round | Bonus |
|---|---|
| 3 / 3 | **+¥200,000** ("Perfect Due Diligence") |
| 2 / 3 | +¥100,000 |
| 1 / 3 | +¥50,000 |
| 0 / 3 | ¥0 |

- **Personal budget** = `BUDGET` + the sum of bonuses over closed rounds. The maximum is ¥1,800,000.
- Compute the budget **on the server** in `src/actions/invest.ts`, and pass it as `p_budget` to `replace_investments`. **That function already takes `p_budget`, so the SQL doesn't change.**
- `getMyInvestments` also returns `budget` and the bonus breakdown.
- Add tests:
  - Budget = ¥1M + bonuses.
  - Investing more than the personal budget is rejected.
  - Bonus counts only closed rounds.
  - Answers for an open round are never returned.
- Re-run `npm run load-test`.

**Leaderboard:** total score = Deal Screening correct (1 per startup) + recall correct (max 4 + 12 = 16). Keep the existing tie-break (earliest last answer). The top scorer is **"Top Deal Screener"**.

**Phone screens:**
- While a round is open, the Screening tab shows it at the top: "Round: <Team> · 3 questions".
- When the round closes, show a result card: **"Round <Team>: 2/3 · +¥100,000 added to your fund"**, plus the correct answers.
- Send an announcement when a round opens ("Recall round: <Team>, 60 seconds!").

### F4. Term Sheet page redesign (~4 h) · needs approvals 4, 5

Reference: the "Space Shark Tank" tool (`/exec` investing page and `?view=dashboard` stage view).

- **Wallet header:** big "**Your fund ¥1,350,000**", with "¥1M + ¥350k due-diligence bonus" underneath, and "Left to invest" updating live.
- **One deal card per startup:** startup color, sector tag, name, hook, 3 facts.
  - **Show the hook and facts only when `investing_open` or `investing_revealed`**, so the cards don't spoil Deal Screening.
- **−/+ buttons in steps of ¥50,000** instead of typing, with the amount and a small bar per card. Your own startup stays disabled, as now.
- **The Invest button only works when the whole fund is allocated.** This is a UI check only; the server keeps allowing ≤ budget.
- **While investing is open, show no per-startup amounts.** Instead show "**87 people have invested**", from a new anon view `investing_progress` (distinct investor count + total yen deployed; no per-startup data).
  - Change `investment_totals` so it returns rows **only when `investing_revealed`**.
  - Update the security tests.

### F5. `/stage` projector page (~5 h) · needs approvals 6, 7

- **Desktop 16:9, very large type**, dark JVA style, startup colors.
- **Admin-only:** reuse `isAdmin()`. It runs on the organizers' laptop, and it is the only page that may show the event code.
- **Read-only:** it changes nothing. It polls `event_state` every 3 s and reads the anon views.

**Modes** (picked automatically from `event_state`):
1. **Join:** QR code to `/register?code=…` (add the `qrcode` package, rebuild Docker with `-V`), the code in large text, and "**45 students · 12 founders · 8 investors have joined**" from a new anon view `attendee_counts` (counts by role).
2. **Now pitching:** current team's name in its color.
3. **Recall round:**
   - Open: "Round: <Team>, answer on your phone" + a 60 s countdown.
   - Closed: each question with the correct answer highlighted and "**68% got it right**".
4. **Investing:**
   - Big 10:00 countdown; key **T** starts it (local timer only).
   - "**87 investors · ¥96,500,000 deployed**". No per-startup numbers.
5. **Reveal** (after `investing_revealed`), MC-driven:
   - First "¥X deployed by N investors".
   - Then **Space / →** reveals the startups **one at a time, from lowest to highest**. The last one is the **Audience Award**.
   - Key **H** hides/shows numbers.
6. **Lucky draw:** when `draw_seq` changes, show the winner's name full-screen (F7).

**Keys:** H = hide numbers, Space/→ = next reveal step, T = timer, F = fullscreen.

### F6. Investor Report on Exit Day (~3 h)

On `/results` after `investing_revealed`: a personal card shaped for an Instagram story (9:16), for people to screenshot and post.

**The card shows:**
- **Investor archetype.** Write it as a pure function in `src/lib/archetype.ts` with unit tests.
  - `s_i` = my share in startup i; `c_i` = the crowd's share in startup i.
  - `max s_i ≥ 0.70` → **"The Conviction Investor"**
  - else, if my biggest bet is the startup with the lowest crowd total → **"The Contrarian"**
  - else, if `Σ|s_i − c_i| ≤ 0.30` → **"The Crowd Whisperer"**
  - else → **"The Diversifier"**
  - These thresholds can be tuned later.
- **"42% of your fund backed the Audience Award winner."**
- Deal Screening + recall score, final fund size, and an **"The Oracle"** badge if every recall round was 3/3.
- JVA logo, "Product Expo 2026", `#JVAProductExpo`.
- If the person invested nothing: show "You didn't invest tonight" and no card.

### F7. Lucky draw (~2 h) · needs approval 8

- **Admin button "Draw a winner":** the server picks uniformly at random among **eligible** attendees:
  - registered
  - ≥1 quiz or recall answer
  - invested > 0
  - not a pitching founder (`startup_id` is null)
  - not drawn already
- Store `draw_winner_name` and increment `draw_seq` in `event_state`. Mark the person as drawn (e.g. `attendees.drawn_at`). Reset clears all of it.
- Several draws are allowed. Tests: eligibility rules, and nobody is drawn twice.

### F8. "My card" QR (~1.5 h) · only if time is left

- **Dashboard section:** QR codes generated **on the phone** from my own LinkedIn URL and `instagram.com/<handle>`, with a switch between the two.
- No new data, no new table. Scanning opens the profile directly.

### Not now (ideas parked for later)

- Top-5 names on the stage after each round (needs opt-in for showing names)
- Lucky-draw tickets weighted by correct answers
- Partner role for real investors ("smart money vs crowd")
- Job titles (Intern → VP)
- Investment thesis tags
- Two investing rounds (before/after the pitches)
- Venue map, booth stamps, "People I met" list, speed-networking screen

---

## 4. Admin run-of-show (also update `docs/GUIDE.md` §4)

| When | Admin does | Stage shows |
|---|---|---|
| 14 Dec | Check Supabase isn't paused. Type RESET → **Reset event** | |
| 18:45 | `registration_open` on, `guessing_open` on | Join |
| 19:00 | Nothing | Join (MC explains the game and prizes) |
| 19:15 | `guessing_open` **off** | |
| Each team ×4 | Set current pitch → **Open Q&A** → Close Q&A → **Open recall round (team)** → about 60–90 s → **Close recall round** | Now pitching → Recall open → Round results |
| 20:00 | `investing_open` on + announcement "Term Sheet is open: 10 minutes!" | Investing (press **T**) |
| 20:08 | Announcement "2 minutes left" | |
| 20:10 | `investing_open` off, `quiz_revealed` on | |
| 20:50 | `investing_revealed` on | Reveal (Space ×5) → Audience Award |
| 20:53 | **Draw a winner** (×N) | Lucky draw |
| 20:55 | MC announces Top Deal Screener and the judges' award | |

---

## 5. Content needed from the 4 teams (deadline Thu 10 Dec)

Per team:
- name, color, sector tag
- hook (1 line) and 3 facts
- **Deal Screening:** 1 true one-line description + 2 decoys
- **Recall:** 3 questions × 3 options + the correct answer. Lab writes these from the team's final deck (deck due Sat 12 Dec).
  - Mix: 1 serious (problem or customer), 1 number guess, 1 about the founders.
  - **Only facts that won't change on the day.** No prices or user counts that teams might tweak.

Also needed: the internship/booth list, the organizing team list, and the venue wifi name and capacity.

## 6. Outside this repo

- **Expo site** (`jvastartupbootcamp.vercel.app/expo.html`): add an "Open app" button from 18:45 on 15 Dec. After the event, turn the page into a recap (Audience Award, photos).
- **Name cards:** a QR to `/register?code=…`, handed out at Luma check-in.
- **Luma email on 14 Dec:** the 4 team names, "you'll get ¥1,000,000 to invest", and the prizes (Top Deal Screener, lucky draw).
- **Prizes:** coffee chat with a guest investor or judge; fast-track interview at a booth startup.
