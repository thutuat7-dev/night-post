-- Topic Draft (room setup): both members pick topics once; server builds Days 2–13 schedule

ALTER TABLE public.rooms
  ADD COLUMN IF NOT EXISTS topic_schedule jsonb;

ALTER TABLE public.members
  ADD COLUMN IF NOT EXISTS topic_picks jsonb,
  ADD COLUMN IF NOT EXISTS topic_picked_at timestamptz;
