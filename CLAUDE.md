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

A **phone-only web app** for JVA's one-day Product Expo. 5 bootcamp startups pitch to 100–200 attendees (students, founders, investors). The event happens **once, live**, so reliability beats extra features.

Attendee journey (all on their phone, opened from a QR code; no install, no account):
1. **Register:** name, role (founder/student/investor), optional organization, interest sectors, optional Instagram/LinkedIn. Founders may pick the startup they pitch with.
2. **Launch pad** (`/launchpad`, the home screen): a pixel-art rocket on its tower. Tapping a section walks the astronaut through its door and opens the real page (Results, Pitch, Quiz, Invest, Group; the hologram opens Timeline). A blinking red light marks live phases, like the tab bar's red dots. The scene is plain canvas code in `src/components/launchpad/scene.ts`; its styles are the `lp-` classes in `globals.css` (CSS modules don't work here: every `.css` file goes through the Tailwind loader). "My badge" opens the **Dashboard:** profile, the recommended internship (most sector overlap), status of each phase, and a **QR card**: a QR code that opens `/card?id=<card_id>`, a public page with the attendee's name, role, intro, Instagram and LinkedIn. Anyone can open it, registered or not.
3. **Quiz** (`/guess`): for each startup, pick the true one-line description out of 3. 1 point per correct answer.
4. **Pitch + Q&A** (`/pitch`): shows who is on stage; attendees send questions while Q&A is open.
5. **Invest** (`/invest`): split up to **¥1,000,000** of virtual money across startups (never your own). Live "demand bars" show the totals while investing is open.
6. **Results** (`/results`): quiz score, rank and leaderboard; investment ranking and the **Audience Award** (the most-funded startup).
7. **Group** (`/group`): a colored networking group (about 20 people each), members' profiles and links, and conversation starters.
8. **Timeline** and **Team** pages; **announcements** pop up on every phone.

The **admin** (`/admin`, password) controls everything by hand: open/close each phase, set the current pitch, send announcements, see questions, delete fake attendees, form/reveal groups, and run a guarded reset.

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
    ST[("event_state row +<br/>investment_totals view<br/>anon can READ")]
    DB[("all other tables<br/>no anon access")]
    FN["SQL functions<br/>replace_investments etc."]
  end
  UI -- "every write: register / guess / invest / ask / admin" --> SA
  SA -- "service-role key" --> DB
  SA --> FN
  UI -- "poll every 3s (5s for demand bars),<br/>only while the tab is visible" --> ST
```

- **Identity:** no login. Registration returns a secret `device_token` (uuid) stored in the phone's localStorage. Every action sends it, and the server looks the attendee up by it. Another browser means a new profile (accepted). There is no recovery.
- **Writes** only happen in server actions, which hold the secret service-role key. The browser never writes to the database.
- **Live reads** (phase flags, current pitch, announcement) all sit in **one row** (`event_state`). Phones poll it straight from Supabase with the public anon key: no WebSockets (Supabase free tier caps Realtime at 200 connections) and no Vercel requests.
- **Investing** runs inside one SQL function (`replace_investments`) that locks the attendee row, re-checks that investing is open, validates the input, then replaces the allocations. Two tabs submitting at once queue up instead of colliding.
- **Quiz answers** live in `src/content/answers.server.ts` (`import "server-only"`), so they can't reach the browser before the reveal.

Stack: Next.js **16.4** (App Router, TypeScript, Tailwind v4, **Cache Components on**), `@supabase/supabase-js`, Supabase CLI local stack, Vitest, Playwright, Docker (`node:22-alpine`). Production target: Vercel Hobby + Supabase Free (Tokyo region).

## 4. Never break (security and fairness rules)

Each rule has a test. If a change makes one of these tests fail, the change is wrong, not the test.

| Rule | Where it lives | Guarded by |
|---|---|---|
| RLS **and** revoked grants on every table. The anon key may only SELECT `event_state` and `investment_totals`. | `supabase/migrations/` | `src/lib/security.db.test.ts` |
| SQL functions: `set search_path = ''`, `revoke execute … from public, anon, authenticated`, `grant execute … to service_role`. | migrations | security tests |
| The service-role key and the admin password are used only in server code (`import "server-only"` files). | `src/lib/supabase/server.ts`, `src/lib/admin-auth.ts` | build fails if imported by client code |
| Every attendee action looks the attendee up by `device_token` and returns `UNKNOWN_ATTENDEE` if not found. The client then clears the token and goes to `/register?reason=stale`. | `src/lib/attendee.server.ts`, `src/lib/identity.ts` | `actions.db.test.ts`, e2e |
| **Every admin action** calls `isAdmin()` itself. Server actions are public POST endpoints, so hiding the admin UI is not protection. | `src/actions/admin.ts` | "every admin action is rejected without the cookie" |
| Phase rules are checked on the server: guess only while `guessing_open`, invest only while `investing_open`, questions only while `qa_open`. | `src/actions/*` (+ inside `replace_investments`) | `actions.db.test.ts` |
| Investing: total ≤ ¥1,000,000; no self-investing; integers ≥ 0; the lock + re-check stays inside one transaction. | `replace_investments` + `src/actions/invest.ts` | security + action tests, `npm run load-test` |
| Correct answers are never sent before `quiz_revealed`; the ranking is never sent before `investing_revealed`. | `src/actions/guess.ts`, `invest.ts`, the `investment_totals` view | "results before the reveal…" |
| Responses contain only public fields: **never** `device_token` (and no other attendee's id on attendee pages). | all actions | "payloads never contain device tokens" |
| QR cards: `card_id` is a separate random id, never the device token or row id. The card page shows only public fields (no email, ids or tokens). | `0003_contact_cards.sql`, `getCard` in `src/actions/attendee.ts` | "QR contact cards" tests |
| Social links are built from validated values: Instagram is stored as a handle (`^[A-Za-z0-9._]{1,30}$`); LinkedIn must be `https://` on `linkedin.com` or a `*.linkedin.com` subdomain. | `src/lib/validation.ts` | `validation.test.ts` |
| Groups: re-forming is refused once `groups_revealed`; revealing is one-way (only a reset clears it). Late registrants are auto-placed in a least-full group. | `assign_groups`, `src/actions/admin.ts`, `src/lib/grouping.ts` | `grouping.test.ts`, action tests |

## 5. Decisions already made (ask the owner before revisiting)

- Phones only: **no projector/big-screen page** (D7).
- **No login and no recovery code.** Identity = device token in localStorage (D17).
- **Polling, not Supabase Realtime** (200-connection cap on the free tier).
- **No offline mode.** Venue wifi is provided; failures show a plain "retry" message.
- Rules live in **TypeScript server actions** (approach B), not in browser-callable database functions.
- Live demand bars while investing is open (D14), read from the `investment_totals` view (D20), with the investor count shown (D18).
- Admin can delete attendees; registration is capped at `MAX_ATTENDEES` (D18). The Audience Award is not tamper-proof without logins (accepted).
- Cut from scope: logo game, missing-letter game, team Google Form, pitch slides.
- English only. Content lives in code files (`src/content/`), not in an admin editor.

Accepted limitations: two registrations racing exactly at `MAX_ATTENDEES` can overshoot by 1. A profile made in the LINE/Instagram in-app browser is lost if the person switches to Safari (the register page shows a hint).

## 6. Project map

```
src/content/          ← event content (startups, answers, internships, sectors, starters, timeline, team)
src/app/              ← pages: register, launchpad, dashboard, guess, pitch, invest, results, group, timeline, team, admin
src/actions/          ← server actions (attendee, guess, invest, qa, admin): ALL rule checks
src/lib/              ← helpers
  scoring.ts grouping.ts matching.ts validation.ts   ← pure logic, unit-tested
  attendee.server.ts admin-auth.ts supabase/server.ts ← server-only
  identity.ts storage.ts useEventState.tsx supabase/browser.ts ← browser side (token, polling)
  supabase/database.types.ts                          ← GENERATED from the DB; don't edit by hand
  types.ts constants.ts                               ← result/error types, BUDGET, poll intervals
src/components/       ← AnnouncementOverlay, BottomNav, ConnectionBanner, ui.tsx (Page, Card, Notice…)
supabase/migrations/  ← database schema (0001_init.sql)
public/rocket.html    ← pixel-art rocket launch pad (static page at /rocket.html); each rocket part opens the real page; /register sends new sign-ups here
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

## 8. Recipes for common changes

**Change event content** (the most common job). Edit files in `src/content/`:
- `startups.ts`: exactly 5 startups, each with `quizOptions`: one true description + 2 decoys.
- `answers.server.ts`: the index of the true option per startup (**0 = first, 1 = second, 2 = third**). TypeScript fails if a startup is missing here.
- `internships.ts`, `timeline.ts`, `team.ts`, `sectors.ts`, `starters.ts` (every sector needs starters; tsc enforces it).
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
- **Docker:** inside the app container, `localhost` is the container itself. Server code uses `SUPABASE_URL_SERVER=http://host.docker.internal:54321`; tests on the Mac use `localhost`. After adding an npm package: `npm install <pkg>` and then `docker compose up -d --build -V` (`-V` renews the container's node_modules volume).
- **Flaky DNS for image registries** ("no such host"): just retry.
- PostgREST returns at most 1000 rows per request. Use `selectAll()` from `attendee.server.ts` for big tables.
- The local Kong gateway allows 512 connections, so the load test caps its burst on purpose.
- The admin panel hides the announcement pop-up on `/admin` on purpose (it covered the controls).

## 10. Status and next steps

- **Done (2026-11-22):** build steps 1–9: scaffold, migration, all pages and actions, unit/DB/e2e tests, load test. Content in `src/content/` is still **placeholder**.
- **Next:** step 10, deploy to Vercel. Create the Supabase project in `ap-northeast-1` (Tokyo), push the migrations, set the env vars on Vercel, pin functions with `vercel.json` `"regions": ["hnd1"]`, make the QR code, then run one short check against the cloud project. Step 11 (optional practice/backup): `Dockerfile.prod` (standalone build) + a free VM with Caddy, pointing at the same cloud Supabase.
- **Needed from organizers:** the real 5 startups with 1 true + 2 decoy descriptions each, the internship list, timeline and team.
- **Event-day checklist:** the day before, check the Supabase project isn't paused (the free tier pauses after 7 idle days), run the guarded reset in `/admin`, and test registration on a real phone, including opening the QR from LINE/Instagram.
