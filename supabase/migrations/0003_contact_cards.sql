-- QR contact cards: each attendee gets a random public id for their card page
-- (/card?id=...), which shows their name, role, intro and social links to
-- whoever scans the QR code on their phone.
--
-- This is deliberately NOT the device_token: the device token is the secret
-- that identifies a phone, while card_id is meant to be shared and only ever
-- unlocks the public card. It is random (not the row id), so cards can't be
-- enumerated.
--
-- No grant changes: `attendees` already has RLS on and every grant revoked from
-- anon/authenticated (0001), and new columns inherit that. Only the server
-- actions (service role) read it. reset_event() deletes every attendee, so it
-- needs no change.

alter table public.attendees
  add column card_id uuid not null unique default gen_random_uuid();
