-- Additive migration: custom 3D tree ornament placement & optional 1-question reading quiz

ALTER TABLE letters
  ADD COLUMN IF NOT EXISTS tree_f double precision,
  ADD COLUMN IF NOT EXISTS tree_angle double precision,
  ADD COLUMN IF NOT EXISTS quiz jsonb;

ALTER TABLE picks
  ADD COLUMN IF NOT EXISTS quiz_guess integer CHECK (quiz_guess BETWEEN 0 AND 2);
