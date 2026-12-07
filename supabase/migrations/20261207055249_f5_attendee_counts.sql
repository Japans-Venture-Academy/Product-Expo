-- F5 (docs/EXPO_CHANGES.md): the /stage Join screen shows
-- "45 students · 12 founders · 8 investors have joined". One row of counts by
-- role: no names, no ids. Runs with its owner's rights like the other public
-- views, so anon can read it but not the attendees table.

create view public.attendee_counts as
select
  (count(*) filter (where role = 'student'))::int as students,
  (count(*) filter (where role = 'founder'))::int as founders,
  (count(*) filter (where role = 'investor'))::int as investors,
  count(*)::int as total
from public.attendees;

revoke all on table public.attendee_counts from anon, authenticated;
grant select on table public.attendee_counts to anon;
