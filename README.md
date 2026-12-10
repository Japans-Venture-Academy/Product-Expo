# Product Expo

A phone web app for JVA's one-day **Product Expo**. Attendees scan a QR code (no app, no account) and:

- 🧩 **screen the deals**: guess what each of the 4 startups really does
- 💬 **ask questions** to the startup on stage
- 💴 **invest** ¥1,000,000 of play money, with live totals and an Audience Award
- 🤝 networking groups with conversation starters (built, but not used on the night)

The event team runs every phase by hand from an **admin page** (`/admin`).

```mermaid
flowchart LR
  Phone["📱 Phone"] -- "answers, investments, questions" --> App["🖥️ Next.js server<br/>(checks every rule)"]
  App --> DB[("🗄️ Supabase")]
  Phone -- "'what's happening now?' every 3s" --> DB
```

## Quick start

Needs Docker Desktop, Node.js 22+ and the Supabase CLI. Full steps are in the guide.

```bash
npm ci
supabase start                 # local database
cp .env.example .env.local     # then fill in the keys from `supabase status`
docker compose up -d           # the app → http://localhost:3000
```

## Docs

- **[docs/GUIDE.md](docs/GUIDE.md)**: plain-language guide (how it works, running it, the event-day admin steps, changing content, building features with Claude). **Start here.**
- **[CLAUDE.md](CLAUDE.md)**: the technical spec and rules that Claude follows in this repo.

## Checks

```bash
npm test            # logic tests
npm run test:db     # server + database security tests (local database)
npm run test:e2e    # the whole event in real browsers
npm run build       # production build
```

## Status

The app is built and tested locally (steps 1–9). Next: deploy to Vercel with a Tokyo Supabase project and create the QR code. Event content in `src/content/` is still placeholder.
