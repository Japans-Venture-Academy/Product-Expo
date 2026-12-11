-- One-tap investment reasons (approved by the owner, komeno, on 2026-12-11).
-- After investing, an attendee may tag each startup they backed with one
-- reason. Only organizers see the result, as counts per startup and reason
-- (admin panel), to share with the founders after the event.
--
-- Private like every other table: RLS on and all grants revoked, no anon view.
-- Rows go with their attendee (on delete cascade), so reset_event(), which
-- deletes every attendee, clears them too. The allowed values mirror
-- INVEST_REASONS in src/content/reasons.ts.

create table public.investment_reasons (
  attendee_id uuid not null references public.attendees (id) on delete cascade,
  startup_id text not null,
  reason text not null check (reason in ('team', 'market', 'product', 'traction', 'impact')),
  primary key (attendee_id, startup_id)
);

alter table public.investment_reasons enable row level security;
revoke all on table public.investment_reasons from anon, authenticated;
