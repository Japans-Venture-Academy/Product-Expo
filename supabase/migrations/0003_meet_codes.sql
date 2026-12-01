-- Personal QR codes for networking. Each attendee gets a random public
-- "meet code"; their QR opens /meet?code=<code>, where another registered attendee
-- sees their public profile and questions to ask them.
--
-- Why not reuse `id` or `device_token`: the device token is the attendee's
-- secret (anyone holding it can act as them), and attendee pages never show
-- another attendee's id. The meet code is only good for viewing a profile.
--
-- 12 hex characters (48 random bits): short enough for an easy-to-scan QR, far
-- too many to guess. The default is volatile, so Postgres gives every existing
-- row its own code when the column is added.
--
-- No grant changes: `attendees` keeps RLS on and every grant revoked from
-- anon/authenticated (0001). reset_event() already deletes every attendee.

alter table public.attendees
  add column meet_code text not null unique
    default substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)
    check (meet_code ~ '^[0-9a-f]{12}$');
