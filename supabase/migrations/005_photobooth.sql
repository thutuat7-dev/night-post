-- Two-person Split-Half Photo Booth (Day 14 Finale)

CREATE TABLE IF NOT EXISTS public.photobooth_duos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL UNIQUE REFERENCES public.rooms(id) ON DELETE CASCADE,
  host_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  guest_id uuid REFERENCES public.members(id) ON DELETE SET NULL,
  filter_style text NOT NULL DEFAULT 'bw',
  paper_style text NOT NULL DEFAULT 'cream',
  host_frames jsonb NOT NULL DEFAULT '[]'::jsonb,
  guest_frames jsonb,
  stickers jsonb NOT NULL DEFAULT '[]'::jsonb,
  final_strip_path text,
  final_thumb_path text,
  status text NOT NULL DEFAULT 'waiting_partner' CHECK (status IN ('waiting_partner', 'complete')),
  host_completed_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);

ALTER TABLE public.photobooth_duos ENABLE ROW LEVEL SECURITY;
GRANT ALL ON TABLE public.photobooth_duos TO service_role;
