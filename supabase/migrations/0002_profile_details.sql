-- Richer sign-up profile and the opt-in "Meet your match" list on the home page.
--
-- No grant changes: `attendees` already has RLS on and every grant revoked from
-- anon/authenticated (0001), and new columns inherit that. Only server actions
-- (service role) read or write these, and they never send `email` to attendee
-- pages. reset_event() already deletes every attendee, so it needs no change.

alter table public.attendees
  -- Required by the sign-up form; nullable here so rows made by older code,
  -- tests and the load test stay valid. Only organizers (admin) ever see it.
  add column email text check (
    email is null or (char_length(email) <= 254 and email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$')
  ),
  -- Optional one-line "about me", shown on match cards and in the group.
  add column intro text check (char_length(intro) <= 100),
  -- What the attendee is here for (ids from src/content/goals.ts).
  add column looking_for text[] not null default '{}',
  -- Opt-in: show this profile in everyone's "Meet your match" list.
  add column show_in_matches boolean not null default false;
