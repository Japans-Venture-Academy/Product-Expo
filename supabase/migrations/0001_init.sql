-- Product Expo schema (build step 2).
--
-- Security model (plan "Database security"): the browser never writes to the
-- database. Every write goes through Next.js server actions holding the
-- service-role key, which bypasses RLS. The public anon key can only read
-- `event_state` and the `investment_totals` view.
--
-- Defense in depth: RLS is enabled on every table AND the table grants are
-- revoked from `anon`/`authenticated`. With RLS alone, an anon SELECT on a
-- table without policies silently returns zero rows; with the grants revoked
-- it fails with "permission denied", which is what the anon-key tests assert.

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.attendees (
  id uuid primary key default gen_random_uuid(),
  -- Secret bearer token stored on the phone (R5/D17). Actions look attendees up
  -- by this; the public `id` is the only identifier other phones ever see.
  device_token uuid not null unique default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 60),
  role text not null check (role in ('founder', 'student', 'investor')),
  organization text check (char_length(organization) <= 80),
  sectors text[] not null default '{}',
  -- Stored as a validated handle; the link is built by the app (R3/D15).
  instagram text check (instagram ~ '^[A-Za-z0-9._]{1,30}$'),
  linkedin text check (linkedin like 'https://%' and char_length(linkedin) <= 200),
  -- The startup a founder is pitching with, if any (excluded from their investing).
  startup_id text check (startup_id is null or role = 'founder'),
  group_index int check (group_index >= 0),
  created_at timestamptz not null default now()
);

-- Single row (id = 1) that every phone polls: phase flags, current pitch and
-- the latest announcement, so one poll covers everything that must feel live.
create table public.event_state (
  id int primary key default 1 check (id = 1),
  -- Regenerated on every reset; phones key "dismissed announcement" by it.
  event_epoch uuid not null default gen_random_uuid(),
  guessing_open boolean not null default false,
  quiz_revealed boolean not null default false,
  current_pitch text,
  qa_open boolean not null default false,
  investing_open boolean not null default false,
  investing_revealed boolean not null default false,
  groups_revealed boolean not null default false,
  announcement text check (char_length(announcement) <= 280),
  announcement_seq int not null default 0,
  updated_at timestamptz not null default now()
);

insert into public.event_state (id) values (1);

create table public.guesses (
  attendee_id uuid not null references public.attendees (id) on delete cascade,
  startup_id text not null,
  option_index smallint not null check (option_index between 0 and 2),
  -- Set by the database (trigger below), never by the client: it is the quiz
  -- tie-break (earliest last answer wins).
  updated_at timestamptz not null default now(),
  primary key (attendee_id, startup_id)
);

create table public.investments (
  attendee_id uuid not null references public.attendees (id) on delete cascade,
  startup_id text not null,
  amount int not null check (amount >= 0),
  primary key (attendee_id, startup_id)
);

create table public.questions (
  id bigint generated always as identity primary key,
  attendee_id uuid not null references public.attendees (id) on delete cascade,
  startup_id text not null,
  body text not null check (char_length(body) between 1 and 280),
  starred boolean not null default false,
  created_at timestamptz not null default now()
);

create index questions_created_at_idx on public.questions (created_at desc);

-- ---------------------------------------------------------------------------
-- updated_at maintained by the database
-- ---------------------------------------------------------------------------

create function public.touch_updated_at() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger guesses_touch before insert or update on public.guesses
  for each row execute function public.touch_updated_at();

create trigger event_state_touch before update on public.event_state
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Live demand bars (R8/D20)
-- ---------------------------------------------------------------------------

-- A view runs with its owner's privileges (security_invoker is off by default),
-- so it can aggregate `investments` even though anon cannot read that table.
-- It only exposes totals, and only while investing is open or revealed, so the
-- ranking stays hidden between "close investing" and "reveal".
create view public.investment_totals as
select
  i.startup_id,
  sum(i.amount)::bigint as total,
  count(*)::int as investor_count
from public.investments i
where i.amount > 0
  and exists (
    select 1 from public.event_state s
    where s.id = 1 and (s.investing_open or s.investing_revealed)
  )
group by i.startup_id;

-- ---------------------------------------------------------------------------
-- Row-level security and grants
-- ---------------------------------------------------------------------------

alter table public.attendees enable row level security;
alter table public.event_state enable row level security;
alter table public.guesses enable row level security;
alter table public.investments enable row level security;
alter table public.questions enable row level security;

revoke all on table
  public.attendees, public.event_state, public.guesses,
  public.investments, public.questions, public.investment_totals
from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;

-- The only two things the anon key can do: read the state row and the totals.
grant select on table public.event_state to anon;
create policy "anon can read event_state" on public.event_state
  for select to anon using (true);

grant select on table public.investment_totals to anon;

-- ---------------------------------------------------------------------------
-- Functions (callable by the service role only)
-- ---------------------------------------------------------------------------

-- Replace all of one attendee's allocations in one transaction (R1/D13).
--   p_allocations: [{"startup_id": "aurora", "amount": 300000}, ...]
--   p_allowed:     startup ids this attendee may invest in (all startups minus
--                  a founder's own); startups live in app config, not the DB.
--   p_budget:      the per-attendee budget (BUDGET in the app).
-- Errors are raised with a stable code as the message; the server action maps
-- them to user-facing results.
create function public.replace_investments(
  p_attendee uuid,
  p_allocations jsonb,
  p_allowed text[],
  p_budget int
) returns void
language plpgsql
set search_path = ''
as $$
declare
  v_open boolean;
  v_total numeric;
begin
  -- 1. Lock the attendee row so two submits from the same person (two tabs)
  --    queue up instead of colliding on the primary key.
  perform 1 from public.attendees where id = p_attendee for update;
  if not found then
    raise exception 'UNKNOWN_ATTENDEE';
  end if;

  -- 2. Re-check the phase inside the transaction, after taking the lock, so a
  --    submit racing the admin's "close investing" cannot land afterwards.
  select investing_open into v_open from public.event_state where id = 1;
  if not coalesce(v_open, false) then
    raise exception 'INVESTING_CLOSED';
  end if;

  -- 3. Validate the input shape and values.
  if jsonb_typeof(p_allocations) is distinct from 'array' then
    raise exception 'INVALID_ALLOCATIONS';
  end if;

  if exists (
    select 1 from jsonb_array_elements(p_allocations) e
    where jsonb_typeof(e) <> 'object'
       or jsonb_typeof(e -> 'startup_id') is distinct from 'string'
       or jsonb_typeof(e -> 'amount') is distinct from 'number'
  ) then
    raise exception 'INVALID_ALLOCATIONS';
  end if;

  if exists (
    select 1 from jsonb_array_elements(p_allocations) e
    where (e ->> 'amount')::numeric <> trunc((e ->> 'amount')::numeric)
  ) then
    raise exception 'INVALID_ALLOCATIONS';
  end if;

  if exists (
    select 1 from jsonb_array_elements(p_allocations) e
    where (e ->> 'amount')::numeric < 0
  ) then
    raise exception 'NEGATIVE_AMOUNT';
  end if;

  if exists (
    select 1 from jsonb_array_elements(p_allocations) e
    group by e ->> 'startup_id'
    having count(*) > 1
  ) then
    raise exception 'DUPLICATE_STARTUP';
  end if;

  if exists (
    select 1 from jsonb_array_elements(p_allocations) e
    where not ((e ->> 'startup_id') = any (p_allowed))
  ) then
    raise exception 'STARTUP_NOT_ALLOWED';
  end if;

  select coalesce(sum((e ->> 'amount')::numeric), 0) into v_total
  from jsonb_array_elements(p_allocations) e;
  if v_total > p_budget then
    raise exception 'OVER_BUDGET';
  end if;

  -- 4. Replace. Zero amounts are not stored, so investor_count stays honest.
  delete from public.investments where attendee_id = p_attendee;
  insert into public.investments (attendee_id, startup_id, amount)
  select p_attendee, e ->> 'startup_id', (e ->> 'amount')::int
  from jsonb_array_elements(p_allocations) e
  where (e ->> 'amount')::numeric > 0;
end;
$$;

-- Post an announcement. The seq is incremented in SQL (not read-modify-write
-- in the app) so two quick announcements can never reuse a number.
create function public.announce(p_text text) returns int
language sql
set search_path = ''
as $$
  update public.event_state
  set announcement = p_text, announcement_seq = announcement_seq + 1
  where id = 1
  returning announcement_seq;
$$;

-- Write group assignments in one statement, refusing once groups are revealed
-- (R7/D19). p_assignments: [{"id": "<attendee uuid>", "group_index": 0}, ...]
create function public.assign_groups(p_assignments jsonb) returns void
language plpgsql
set search_path = ''
as $$
begin
  -- Lock the state row so a concurrent "reveal groups" waits for this to finish.
  if (select groups_revealed from public.event_state where id = 1 for update) then
    raise exception 'GROUPS_LOCKED';
  end if;

  update public.attendees a
  set group_index = (x ->> 'group_index')::int
  from jsonb_array_elements(p_assignments) x
  where a.id = (x ->> 'id')::uuid;
end;
$$;

-- Guarded reset (admin types RESET): wipe attendees (cascading to guesses,
-- investments and questions), close every phase and start a new epoch so
-- phones from a rehearsal treat the next run as fresh.
create function public.reset_event() returns void
language plpgsql
set search_path = ''
as $$
begin
  delete from public.attendees where true;
  update public.event_state set
    event_epoch = gen_random_uuid(),
    guessing_open = false,
    quiz_revealed = false,
    current_pitch = null,
    qa_open = false,
    investing_open = false,
    investing_revealed = false,
    groups_revealed = false,
    announcement = null,
    announcement_seq = 0
  where id = 1;
end;
$$;

-- Supabase grants EXECUTE on new functions to anon/authenticated by default
-- privileges, so revoking from PUBLIC alone is not enough.
revoke execute on function
  public.replace_investments(uuid, jsonb, text[], int),
  public.announce(text),
  public.assign_groups(jsonb),
  public.reset_event(),
  public.touch_updated_at()
from public, anon, authenticated;

grant execute on function
  public.replace_investments(uuid, jsonb, text[], int),
  public.announce(text),
  public.assign_groups(jsonb),
  public.reset_event()
to service_role;
