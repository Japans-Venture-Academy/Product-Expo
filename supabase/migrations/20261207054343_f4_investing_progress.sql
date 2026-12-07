-- F4 (docs/EXPO_CHANGES.md): no live per-startup demand while investing is
-- open. Phones (and the stage) only see how many people have invested and how
-- much has been deployed in total; per-startup totals appear only after the
-- admin reveals the investing results. Replaces the live demand bars (D14/D20).

-- Per-startup totals: now only after investing_revealed (was: open or revealed).
create or replace view public.investment_totals as
select
  i.startup_id,
  sum(i.amount)::bigint as total,
  count(*)::int as investor_count
from public.investments i
where i.amount > 0
  and exists (
    select 1 from public.event_state s
    where s.id = 1 and s.investing_revealed
  )
group by i.startup_id;

-- One row, no per-startup and no per-person data: the number of people who
-- have invested and the total yen deployed. Runs with its owner's rights, like
-- the other public views, so anon can read it but not the investments table.
create view public.investing_progress as
select
  count(distinct i.attendee_id)::int as investor_count,
  coalesce(sum(i.amount), 0)::bigint as total_deployed
from public.investments i
where i.amount > 0;

revoke all on table public.investment_totals, public.investing_progress from anon, authenticated;
grant select on table public.investment_totals, public.investing_progress to anon;
