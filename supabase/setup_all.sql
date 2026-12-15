-- Night Post — Supabase Postgres Schema & Row Level Security
-- All locking rules run in Next.js server route handlers using the Service Role key.
-- Client keys (anon / authenticated) are denied direct table access via RLS.

create extension if not exists "pgcrypto";

create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  start_at timestamptz not null default '2026-12-11T00:00:00+07:00',
  unlock_at timestamptz not null default '2026-12-25T00:00:00+07:00',
  created_at timestamptz not null default now()
);

create table if not exists public.members (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  display_name text not null,
  pin_hash text not null,
  string_color text not null check (string_color in ('brick_red', 'pine_green')),
  created_at timestamptz not null default now()
);

create index if not exists idx_members_room_id on public.members(room_id);

create table if not exists public.letters (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  author_id uuid not null references public.members(id) on delete cascade,
  day_index int not null check (day_index between 1 and 14),
  greeting text not null default '',
  body text not null default '',
  word_count int not null default 0,
  checklist jsonb not null default '[false, false, false]'::jsonb,
  stamp_path text,
  thumb_path text,
  secret_hash text,
  secret_plain text,
  secret_len int,
  hint_first text,
  lie_index int check (lie_index is null or lie_index between 0 and 3),
  lie_facts jsonb,
  tree_f double precision,
  tree_angle double precision,
  status text not null default 'draft' check (status in ('draft', 'sealed')),
  sealed_at timestamptz,
  updated_at timestamptz not null default now(),
  unique (room_id, author_id, day_index)
);

create index if not exists idx_letters_room_day on public.letters(room_id, day_index);

create table if not exists public.picks (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  reader_id uuid not null references public.members(id) on delete cascade,
  letter_id uuid not null references public.letters(id) on delete cascade,
  pick_date date not null,
  solved_at timestamptz,
  attempts int not null default 0,
  lie_guess int check (lie_guess is null or lie_guess between 0 and 3),
  created_at timestamptz not null default now(),
  unique (reader_id, pick_date),
  unique (reader_id, letter_id)
);

create index if not exists idx_picks_room_reader on public.picks(room_id, reader_id);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  letter_id uuid not null references public.letters(id) on delete cascade,
  reader_id uuid not null references public.members(id) on delete cascade,
  ta numeric(2,1) not null check (ta >= 1.0 and ta <= 9.0),
  cc numeric(2,1) not null check (cc >= 1.0 and cc <= 9.0),
  lr numeric(2,1) not null check (lr >= 1.0 and lr <= 9.0),
  gra numeric(2,1) not null check (gra >= 1.0 and gra <= 9.0),
  overall numeric(2,1) not null check (overall >= 1.0 and overall <= 9.0),
  favourite_start int not null,
  favourite_end int not null,
  corrections jsonb not null default '[]'::jsonb,
  comment text not null,
  sticker text,
  created_at timestamptz not null default now(),
  thanks_text text,
  thanks_at timestamptz,
  unique (letter_id, reader_id)
);

-- Enable Row Level Security on every table (service role bypasses RLS; clients cannot query tables directly)
alter table public.rooms enable row level security;
alter table public.members enable row level security;
alter table public.letters enable row level security;
alter table public.picks enable row level security;
alter table public.reports enable row level security;

-- Create private storage bucket for stamps
insert into storage.buckets (id, name, public)
values ('stamps', 'stamps', false)
on conflict (id) do nothing;

-- Additive migration: custom 3D tree ornament placement & optional 1-question reading quiz

ALTER TABLE letters
  ADD COLUMN IF NOT EXISTS tree_f double precision,
  ADD COLUMN IF NOT EXISTS tree_angle double precision,
  ADD COLUMN IF NOT EXISTS quiz jsonb;

ALTER TABLE picks
  ADD COLUMN IF NOT EXISTS quiz_guess integer CHECK (quiz_guess BETWEEN 0 AND 2);

-- Reading Check (Days 2–14): 4-option IELTS Reading question per letter
ALTER TABLE public.letters
  ADD COLUMN IF NOT EXISTS quiz_question text,
  ADD COLUMN IF NOT EXISTS quiz_options jsonb,
  ADD COLUMN IF NOT EXISTS quiz_correct smallint CHECK (quiz_correct IS NULL OR quiz_correct BETWEEN 0 AND 3),
  ADD COLUMN IF NOT EXISTS quiz_evidence_start int,
  ADD COLUMN IF NOT EXISTS quiz_evidence_end int;

ALTER TABLE public.picks
  ADD COLUMN IF NOT EXISTS quiz_choice smallint CHECK (quiz_choice IS NULL OR quiz_choice BETWEEN 0 AND 3),
  ADD COLUMN IF NOT EXISTS quiz_correct boolean,
  ADD COLUMN IF NOT EXISTS quiz_answered_at bigint;

-- Topic Draft (room setup): both members pick topics once; server builds Days 2–13 schedule
ALTER TABLE public.rooms
  ADD COLUMN IF NOT EXISTS topic_schedule jsonb;

ALTER TABLE public.members
  ADD COLUMN IF NOT EXISTS topic_picks jsonb,
  ADD COLUMN IF NOT EXISTS topic_picked_at timestamptz;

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
