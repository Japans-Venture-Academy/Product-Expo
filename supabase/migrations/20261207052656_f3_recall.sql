-- F3 (docs/EXPO_CHANGES.md): recall rounds and bonus capital.
--
-- After each pitch the admin opens that startup's recall round (3 questions).
-- Attendees answer on their phone until the admin closes it. Closing reveals
-- the answers: that is the moment the correct options enter the database
-- (recall_key), so they can never be read before the reveal. The correct
-- answers otherwise live only in src/content/answers.server.ts.

-- ---------------------------------------------------------------------------
-- Tables and columns
-- ---------------------------------------------------------------------------

create table public.recall_answers (
  attendee_id uuid not null references public.attendees (id) on delete cascade,
  question_id text not null,
  option_index smallint not null check (option_index between 0 and 2),
  -- Set by the trigger below (leaderboard tie-break: earliest last answer).
  updated_at timestamptz not null default now(),
  primary key (attendee_id, question_id)
);

create trigger recall_answers_touch before insert or update on public.recall_answers
  for each row execute function public.touch_updated_at();

-- The answer key of closed rounds only, written by close_recall_round().
create table public.recall_key (
  question_id text primary key,
  startup_id text not null,
  correct_index smallint not null check (correct_index between 0 and 2)
);

alter table public.event_state
  -- The startup whose round is open right now (at most one).
  add column recall_round text,
  -- Rounds that are finished and revealed. Closed is final: its answers are out.
  add column recall_closed text[] not null default '{}';

alter table public.recall_answers enable row level security;
alter table public.recall_key enable row level security;
revoke all on table public.recall_answers, public.recall_key from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Public aggregate: per question of a CLOSED round, the correct option and how
-- many answerers got it right. Counts only, no per-person data. Like
-- investment_totals, the view runs with its owner's rights, so anon can read
-- it without being able to read the tables behind it.
-- ---------------------------------------------------------------------------

create view public.recall_question_stats as
select
  k.startup_id,
  k.question_id,
  k.correct_index,
  count(a.attendee_id)::int as answer_count,
  (count(a.attendee_id) filter (where a.option_index = k.correct_index))::int as correct_count,
  (case
    when count(a.attendee_id) = 0 then 0
    else round(100.0 * count(a.attendee_id) filter (where a.option_index = k.correct_index) / count(a.attendee_id))
  end)::int as percent_correct
from public.recall_key k
left join public.recall_answers a on a.question_id = k.question_id
where exists (
  select 1 from public.event_state s
  where s.id = 1 and k.startup_id = any (s.recall_closed)
)
group by k.startup_id, k.question_id, k.correct_index;

revoke all on table public.recall_question_stats from anon, authenticated;
grant select on table public.recall_question_stats to anon;

-- ---------------------------------------------------------------------------
-- Functions (service role only). The admin server actions call these; each
-- locks the event_state row so two admin clicks, or "open recall" racing
-- "open investing", can't both win.
-- ---------------------------------------------------------------------------

create function public.open_recall_round(p_startup text) returns void
language plpgsql
set search_path = ''
as $$
declare
  v_state public.event_state%rowtype;
begin
  select * into v_state from public.event_state where id = 1 for update;
  if v_state.recall_round is not null then
    raise exception 'RECALL_ROUND_OPEN';
  end if;
  if p_startup = any (v_state.recall_closed) then
    raise exception 'RECALL_ALREADY_CLOSED';
  end if;
  if v_state.investing_open then
    raise exception 'INVESTING_OPEN';
  end if;
  update public.event_state set recall_round = p_startup where id = 1;
end;
$$;

-- p_key: [{"question_id": "aurora-q1", "correct_index": 1}, ...] for the
-- round being closed, from answers.server.ts.
create function public.close_recall_round(p_startup text, p_key jsonb) returns void
language plpgsql
set search_path = ''
as $$
declare
  v_round text;
begin
  select recall_round into v_round from public.event_state where id = 1 for update;
  if v_round is distinct from p_startup then
    raise exception 'NO_RECALL_ROUND';
  end if;

  insert into public.recall_key (question_id, startup_id, correct_index)
  select e ->> 'question_id', p_startup, (e ->> 'correct_index')::smallint
  from jsonb_array_elements(p_key) e
  on conflict (question_id) do update
    set startup_id = excluded.startup_id, correct_index = excluded.correct_index;

  update public.event_state set
    recall_round = null,
    recall_closed = array_append(recall_closed, p_startup)
  where id = 1;
end;
$$;

-- Reset also clears the recall state and the revealed answer key.
-- (recall_answers go with the attendees: on delete cascade.)
create or replace function public.reset_event() returns void
language plpgsql
set search_path = ''
as $$
begin
  delete from public.attendees where true;
  delete from public.recall_key where true;
  update public.event_state set
    event_epoch = gen_random_uuid(),
    registration_open = false,
    guessing_open = false,
    quiz_revealed = false,
    current_pitch = null,
    qa_open = false,
    recall_round = null,
    recall_closed = '{}',
    investing_open = false,
    investing_revealed = false,
    groups_revealed = false,
    announcement = null,
    announcement_seq = 0
  where id = 1;
end;
$$;

revoke execute on function
  public.open_recall_round(text),
  public.close_recall_round(text, jsonb),
  public.reset_event()
from public, anon, authenticated;

grant execute on function
  public.open_recall_round(text),
  public.close_recall_round(text, jsonb),
  public.reset_event()
to service_role;
