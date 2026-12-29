-- How the organizer reaches a volunteer. Only ever returned to the event's organizer.
-- Sign-ups made before this migration have neither, so both default to empty.

ALTER TABLE volunteer_signups ADD COLUMN full_name TEXT NOT NULL DEFAULT '';
ALTER TABLE volunteer_signups ADD COLUMN phone TEXT NOT NULL DEFAULT '';
