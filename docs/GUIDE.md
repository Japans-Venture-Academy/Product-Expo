# Product Expo app: the simple guide

This guide is for everyone on the team, **including people who have never coded**. You build features by asking Claude in plain English. This page explains what the app is, how to run it on your computer, and how to work with Claude safely.

---

## 1. What the app does

At the Product Expo, 5 startups pitch on stage. Attendees scan a QR code and use this website on their phone:

| Step | What the attendee does | Page |
|---|---|---|
| 1 | Registers (name, role, interests). No password, no app to install. | `/register` |
| 2 | Lands on the **launch pad**: a pixel rocket where each part (Results, Pitch, Quiz, Invest, Group, plus the Timeline hologram) is a door. Tapping one walks the astronaut inside and opens that page. A red light marks whatever is live right now. | `/launchpad` |
| 2b | Taps "My badge" to see their profile, QR card and recommended internship | `/dashboard` |
| 3 | Guesses what each startup really does (quiz) | `/guess` |
| 4 | Sends questions to the startup on stage | `/pitch` |
| 5 | Invests ¥1,000,000 of play money in the startups they like | `/invest` |
| 6 | Sees their quiz score and which startup won the Audience Award | `/results` |
| 7 | Gets a colored networking group to meet people | `/group` |

The event team controls everything from the **admin page** (`/admin`), for example "open the quiz now" or "reveal the results now".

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
Open `.env.local` and fill in the keys printed by `supabase status`: `ANON_KEY` goes into `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `SERVICE_ROLE_KEY` into `SUPABASE_SERVICE_ROLE_KEY`. Pick any `ADMIN_PASSWORD`. **Never share or commit this file.**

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

1. **Before doors open:** type `RESET` and press **Reset event** (wipes rehearsal data).
2. **Open guessing** while people arrive. **Close guessing** before the first pitch.
3. For each pitch: pick the startup in **Current pitch → Set pitch**. Press **Open Q&A** during questions, then **Close Q&A**. Questions appear in the list (you can ★ star good ones).
4. **Open investing** after the pitches. People see live totals. **Close investing** when time's up.
5. **Reveal quiz** and **Reveal investing** for the big moment (Audience Award).
6. **Form groups**, then **Reveal groups**. After revealing, groups are locked. People who register later are added automatically.
7. **Send announcement** any time: it pops up on every phone.
8. Fake or duplicate attendee? Press **Delete** next to their name.

## 5. Changing the content (startups, quiz, internships…)

All event content lives in `src/content/`. You can ask Claude, for example: *"Replace the placeholder startups with these 5: …"*

| File | What's inside |
|---|---|
| `startups.ts` | The 5 startups. Each has 3 quiz options: 1 true description and 2 fake ones. |
| `answers.server.ts` | Which option is true for each startup. **Counting starts at 0**: 0 = first, 1 = second, 2 = third. |
| `internships.ts` | The internship board (used for recommendations) |
| `sectors.ts` | Interest sectors people can pick |
| `starters.ts` | Conversation starters for groups |
| `timeline.ts`, `team.ts` | The schedule and the organizing team |

**Still needed from organizers:** the real 5 startups, each with 1 true and 2 believable fake one-liners.

## 6. Building new features with Claude

Open Claude Code in this folder. Claude automatically reads `CLAUDE.md` (the technical rules), so you don't need to explain the setup.

**Good ways to ask:**
- *"Explain how the investing page works before changing anything."*
- *"Add a 'favorite startup' button on the pitch page. Explain your plan first."*
- *"Change the budget text to say 'virtual yen'."*
- *"Something's broken: the results page shows an error. Investigate and tell me why."*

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
