# Product Expo app: the simple guide

This guide is for everyone on the team, **including people who have never coded**. You build features by asking Claude in plain English. This page explains what the app is, how to run it on your computer, and how to work with Claude safely.

---

## 1. What the app does

At the Product Expo (Tue 15 Dec 2026), 4 startups pitch on stage. Everyone in the room plays an investor. Attendees scan a QR code and use this website on their phone:

| Step | What the attendee does | Page |
|---|---|---|
| 1 | **Join the Fund**: registers (name, role, interests). No password, no app to install. | `/register` |
| 2 | Lands on the **launch pad**: a pixel rocket on its tower. Each part of the rocket is a door, from the bottom up in the order of the evening: Dashboard, Screening, Pitch, Invest (the green Timeline hologram is a door too, and the General in green beside the rocket calls you over to the Internship Board). Tapping one walks the astronaut inside and opens that page. A red **LIVE** badge marks whatever is open right now. | `/launchpad` |
| 2b | **Badge** (or "My badge"): the astronaut's computer, with three tabs at the top. **Mission**: their profile, where each part of the evening stands, and their **stamps** (tap a locked one to see how to get it; all 6 = the full badge; **Sharp Eye**, for all 8 Deal Screening answers right, is a bonus stamp on its own row). **Crew**: Meet your match, a wall of astronauts, one for each person who chose to be listed (the gold squares count what you share; tap one for their card and links). Anyone who is switched off there doesn't see the others, only how many there are. Their own QR card is the **My QR** button on the launch pad. **Results**: Exit Day (step 7). A "Scroll" arrow at the bottom shows there's more below; Exit at the bottom left goes back to the rocket. When another attendee scans their QR card, that person also sees a few questions to ask them, picked from their profile. The question wording lives in `src/content/questions.ts`. | `/dashboard` |
| 2c | **Internship Board** (tap the General on the launch pad and talk to him): a 1-minute "what kind of intern are you?" quiz. The result is a flip card (type, strengths, a startup match) and a button to the JVA Internship Board website. Nothing is saved on the server. The questions and types live in `src/content/interntype.ts`. | `/internships` |
| 3 | **Deal Screening**: guesses what each startup really does, and one number from its pitch ("Guess the number"). It is the rocket's **stamp office**: one startup at a time. You see the astronaut from behind, like in the other rooms: the four cassettes lie flat in a little holder on his desk, showing only their names. Tapping one makes him pull it out and punch it into the reader in front of him; once it is in, the screen shows that startup's two questions as paper slips (answers can change until screening closes), and he presses WRITE on the reader once both are answered. Answering all 8 earns the **Screener stamp**: he types it in on his keyboard and it appears on the card on the wall, right or wrong. Right answers also grow their fund once screening closes: 8/8 = +¥200,000 (and the Sharp Eye stamp), 6–7 = +¥100,000, 4–5 = +¥50,000. After the answers are revealed, a sticker on each cassette lights green (both right), yellow-green (one right) or grey (none). Like the Dashboard and Term Sheet rooms, there is no tab bar: the Exit arrow at the bottom goes back to the rocket. | `/guess` |
| 4 | **Pitch Meeting**: sends questions to the startup on stage ("Ask the Founder") | `/pitch` |
| 5 | **Recall round** after each pitch: 3 quick questions about the team that just pitched. Right answers add bonus money to their fund (up to +¥200,000 per round). While a round is open the screen switches to its questions and a red warning light spins; the Recall button at the top switches back and forth, and shows past round results later. | `/guess` |
| 6 | **Term Sheet**: invests their fund (¥1,000,000 + screening bonus + recall bonus, clearly marked "not real money") with the sliders, or with −/+ (¥50,000 steps) and "Fill the rest" in each tank's card. Each tank's card also has **Read the brief**: the same 7 lines for every startup (Problem, Solution, Customer, Evidence, Ask, Next milestone, Open question). They must place the whole fund before pressing Invest; a line says how much is left. Invest brings up a **term sheet** with their name and split, which they **sign with a finger** (the signature stays on their phone); signing saves. Right after, an optional card asks **why** they backed each startup (one tap: Team, Market, Product, Traction or Impact). Organizers see the counts under "Why they invested" in `/admin`, to pass on to the founders. While it's open they only see how many people have invested, not who's winning. | `/invest` |
| 7 | **Exit Day** (the Badge page's **Results** tab): sees their score (Deal Screening + recall, out of 20) and which startup won the Audience Award. Then **Play your Wrapped**: full-screen stories of their night (their investor type, how they compare with the room, their stamps and the full badge, their rank) and a story image to share. When the results are revealed, the rocket on the launch pad counts down, lifts off and sets off fireworks, then a card offers **Play my Wrapped** (nothing opens until they tap it). | `/dashboard#results` |

The networking-group page (`/group`) still exists but is hidden from the menu: groups are not used on the night.

The event team controls everything from the **admin page** (`/admin`), for example "open the quiz now" or "reveal the results now". A **stage page** (`/stage`) runs on the projector laptop: it shows the QR code and event code, who's pitching, the recall answers, the investing countdown and the big reveal. It needs the admin login too.

## 2. How it works (the 30-second version)

```mermaid
flowchart LR
  Phone["📱 Attendee's phone"] -- "sends answers, investments, questions" --> App["🖥️ The app's server<br/>(checks every rule)"]
  App --> DB[("🗄️ Database<br/>(Supabase)")]
  Phone -- "asks every 3 seconds:<br/>'what's happening now?'" --> DB
  Admin["🧑‍💼 Admin page"] --> App
```

- Think of the **server** as a security guard. Phones can't change anything in the database directly. They ask the server, and the server checks the rules first (is the quiz still open? is this more than ¥1,000,000?).
- Every 3 seconds, each phone asks the database "what's happening now?". That's how a phone notices "the quiz just closed" within a few seconds.
- Each phone remembers who you are with a secret code saved in that browser. Using a different phone or browser means registering again.

## 3. Run it on your computer

### One-time setup
Install these (ask Claude to walk you through any of them):
1. **Docker Desktop** runs the app and database in "containers" (little sealed boxes) on your computer. Open it, and keep it running.
2. **Node.js** (version 22 or newer).
3. **Supabase CLI** runs the database locally. On Mac: `brew install supabase/tap/supabase`.

Then, in a terminal inside this project folder:
```bash
npm ci                              # download the code libraries
npx playwright install chromium     # browser used by the automatic tests
supabase start                      # start the local database (first time takes a while)
cp .env.example .env.local          # create your settings file
```
Open `.env.local` and fill in the keys printed by `supabase status`: `ANON_KEY` goes into `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `SERVICE_ROLE_KEY` into `SUPABASE_SERVICE_ROLE_KEY`. Pick any `ADMIN_PASSWORD` and any `EVENT_CODE` (the code attendees type to register). **Never share or commit this file.** If you change `EVENT_CODE` later, restart the app (on Vercel: redeploy). Until then it still expects the old code and everyone gets "That event code doesn't match".

### Every time you work
```bash
supabase start          # 1. database
docker compose up -d    # 2. the app
```
Then open:
- **http://localhost:3000**: the app (use your browser's phone view; a real phone can't reach your laptop's local database, so test real phones after it's online)
- **http://localhost:3000/admin**: the admin page (password = `ADMIN_PASSWORD` in `.env.local`)
- **http://localhost:54323**: Supabase Studio, a viewer for everything in the database

Tip: to act as several attendees at once, use different browsers or private windows. Each one is a separate "phone".

## 4. Running the event (admin page, in order)

**Easiest way: the Host remote** at the top of the admin page. It lists the whole evening as steps (doors open → for each team: pitching, Q&A, recall round, round results → Term Sheet open → investing closed → results revealed). Press **▶** for the next step; it flips the right switches below for you, and the stage follows. **◀ Undo** goes back one step, except for recall rounds: an open round can only be closed, and a closed round is final. Steps that can't be taken back ask "are you sure?" first. Teams go in the order of `src/content/startups.ts`. The switches below still work, and the remote follows them, so the list below is the same evening done by hand.

**Timeline on phones:** the Timeline page shows what is happening now. The Host remote moves it for you (doors open → opening → pitches → Term Sheet → networking → results). If the evening runs differently, tap the item that is happening now in the **Timeline on phones** card, right under the remote. "End: that's a wrap" finishes it; "Not started" puts it back before doors.

The rarely used tools (attendee list with Delete, groups, Reset event) are in the collapsed **Admin tools** section at the bottom: tap it to open.

1. **Before doors open:** open **Admin tools**, type `RESET` and press **Reset event** (wipes rehearsal data). A reset also closes registration.
   On the projector laptop, open `/stage`, log in with the admin password and press **F** for fullscreen. The stage changes screen by itself as you work in the admin page.
2. **18:45, doors open:** press **Open registration**. People can only register while it's open, and only with the **event code**. The code is printed on the name cards and shown with the QR on the stage page; the QR link `/register?code=…` fills it in for them. The admin page only tells you whether the code is set. Press **Close registration** if you ever need to stop sign-ups.
3. **Open guessing** while people arrive. **Close guessing** before the first pitch.
4. For each pitch: pick the startup in **Current pitch → Set pitch**. Press **Open Q&A** during questions, then **Close Q&A**. Questions appear in the list (you can ★ star good ones).
   Then, in **Recall rounds**, press **Open round** next to that team. Every phone gets a pop-up. The card shows how many people are answering. After about 60–90 seconds press **Close recall round**: the answers are revealed and the bonus money is added. A closed round can't be reopened. Only one round can be open at a time.
5. **Open investing** after the pitches. On the stage, press **T** to start the 10-minute countdown. (it refuses while a recall round is still open). Phones only show how many people have invested; the amount per startup stays secret until you press **Reveal investing**. **Close investing** when time's up.
6. **Reveal quiz** and **Reveal investing** for the big moment (Audience Award). On the stage, the MC presses **Space** (or →): first the total yen deployed, then one startup per press from the lowest to the highest. The last one is the Audience Award. **H** hides/shows the numbers, **←** goes back a step.
7. (Not used on the night.) In **Admin tools**: **Form groups**, then **Reveal groups**. After revealing, groups are locked. People who register later are added automatically.
8. **Send announcement** any time: it pops up on every phone.
9. Fake or duplicate attendee? In **Admin tools**, press **Delete** next to their name.

## 5. Changing the content (startups, quiz, internships…)

All event content lives in `src/content/`. You can ask Claude, for example: *"Replace the placeholder startups with these 5: …"*

| File | What's inside |
|---|---|
| `startups.ts` | The 4 startups: name, color, sector tag, a one-line hook, 3 facts, 3 Deal Screening options (1 true + 2 fake, all from the same field), a "Guess the number" question (`number`) and 3 recall questions. |
| `answers.server.ts` | Which option is true for each startup (`ANSWERS`), each number question (`NUMBER_ANSWERS`) and each recall question (`RECALL_ANSWERS`). **Counting starts at 0**: 0 = first, 1 = second, 2 = third. |
| `briefs.server.ts` | The investment brief of each startup: Problem, Solution, Customer, Evidence, Ask, Next milestone, Open question. Phones see it in the Term Sheet (tap a tank, then "Read the brief") only once investing opens. |
| `internships.ts` | The internship board (used for recommendations); `booth` marks companies with a booth |
| `sectors.ts` | Interest sectors people can pick |
| `starters.ts` | Conversation starters for groups |
| `timeline.ts`, `team.ts` | The schedule and the organizing team. On the Timeline page a small rocket flies down the schedule to what is happening now, as the admin moves it. To rehearse, open `/timeline?at=19:30` (any time on event day) and it flies to that time by the clock. Each item's `cue` tells the Host remote which step moves the timeline there: keep all six. |

**Still needed from organizers** (by Thu 10 Dec): the real 4 teams' content (see `docs/EXPO_CHANGES.md` §5), the internship/booth list and the organizing team. The timeline is already the real one.

## 6. Building new features with Claude

Open Claude Code in this folder. Claude automatically reads `CLAUDE.md` (the technical rules), so you don't need to explain the setup.

**Good ways to ask:**
- *"Explain how the investing page works before changing anything."*
- *"Add a 'favorite startup' button on the pitch page. Explain your plan first."*
- *"Change the budget text to say 'virtual yen'."*
- *"Something's broken: the Results tab on the Badge page shows an error. Investigate and tell me why."*

**Always ask Claude to:**
- explain the plan **before** changing code
- **run the checks** and show you the result (it should say *passed*)
- tell you the link where you can see the change

**Things to be careful about.** Claude will warn you if a request does one of these:
- showing quiz answers or rankings before the admin reveals them
- adding logins or collecting more personal data
- changing the database structure (possible, but needs care)
- anything with **"deploy", "reset", "delete", "push"**: Claude asks before doing these

**What "the checks" are:** automatic tests that act like hundreds of fake attendees and confirm nothing broke. The main ones are `npm test`, `npm run test:db` and `npm run test:e2e`. The last two **erase your local test data**, which is normal. This never touches the real event database.

## 7. When something goes wrong

| You see | Try this |
|---|---|
| "Can't reach the event server. Retrying…" banner | The database isn't running: `supabase start` |
| Page doesn't load at localhost:3000 | Open Docker Desktop, then run `docker compose up -d` |
| "no such host" while Docker downloads | Internet hiccup. Run the same command again. |
| "Please register again" | Your attendee was deleted or the event was reset. Register again. |
| Anything else | Paste the error message to Claude and ask *"what does this mean and how do we fix it?"* |

## 8. Words you might hear

- **Server action:** a function on the server that the page calls to save something. It's where the rules are checked.
- **Database / Supabase:** where all the data is stored. "Supabase" is the service we use.
- **Migration:** a file describing a change to the database structure.
- **Polling:** a phone asking "anything new?" every few seconds.
- **RLS (row-level security):** database rules that stop phones from reading or changing data they shouldn't.
- **Docker / container:** a sealed box that runs a program the same way on every computer.
- **Deploy:** putting the app on the internet for real (not done yet; it will be Vercel).

## 9. What's done and what's next

- ✅ The whole app works on a local computer and passes all tests (including a test with 200 fake phones).
- ⏳ Next: put it online (Vercel + a Supabase project in Tokyo) and make the QR code.
- ⏳ Replace the placeholder content with the real startups, internships, timeline and team.
