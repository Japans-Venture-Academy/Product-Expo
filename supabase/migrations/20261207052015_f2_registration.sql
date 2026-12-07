-- F2 (docs/EXPO_CHANGES.md): registration needs an event code (checked in the
-- register server action against the server-only EVENT_CODE env var) and is
-- only possible while the admin has registration open.

alter table public.event_state
  add column registration_open boolean not null default false;

-- Same reset as before, plus the new flag. `create or replace` keeps the
-- function's grants; they are repeated below anyway so this file stands alone.
create or replace function public.reset_event() returns void
language plpgsql
set search_path = ''
as $$
begin
  delete from public.attendees where true;
  update public.event_state set
    event_epoch = gen_random_uuid(),
    registration_open = false,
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

revoke execute on function public.reset_event() from public, anon, authenticated;
grant execute on function public.reset_event() to service_role;
