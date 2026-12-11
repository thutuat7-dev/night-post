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
