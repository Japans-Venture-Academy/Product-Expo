-- Timeline on phones follows the organizers (2026-12-11).
--
-- timeline_now = the index of the TIMELINE item (src/content/timeline.ts) that
-- is happening now: null before the event starts, TIMELINE.length once it is
-- over. The admin's Host remote moves it along with the run of show, and the
-- admin can set it by hand. Phones read it with the rest of event_state
-- (anon can already SELECT that row; this is not personal data).

alter table public.event_state
  add column timeline_now smallint check (timeline_now between 0 and 20);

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
    announcement_seq = 0,
    timeline_now = null
  where id = 1;
end;
$$;

revoke execute on function public.reset_event() from public, anon, authenticated;
grant execute on function public.reset_event() to service_role;
