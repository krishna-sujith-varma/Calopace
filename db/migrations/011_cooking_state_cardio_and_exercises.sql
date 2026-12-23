-- ====================================================================
-- Calopace Migration 011: USDA Cooking State, Extended Exercises & Cardio Logs
-- ====================================================================

-- 1. Track FDC ID & cooked/raw state on public.foods
ALTER TABLE public.foods
  ADD COLUMN IF NOT EXISTS fdc_id INT,
  ADD COLUMN IF NOT EXISTS cooking_state TEXT NOT NULL DEFAULT 'as_is';

ALTER TABLE public.foods DROP CONSTRAINT IF EXISTS foods_cooking_state_check;
ALTER TABLE public.foods
  ADD CONSTRAINT foods_cooking_state_check
  CHECK (cooking_state IN ('cooked', 'raw', 'as_is'));

CREATE UNIQUE INDEX IF NOT EXISTS idx_foods_fdc_id
  ON public.foods (fdc_id) WHERE fdc_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_foods_cooking_state
  ON public.foods (cooking_state);

-- 2. Track free-exercise-db metadata columns on public.exercises
ALTER TABLE public.exercises
  ADD COLUMN IF NOT EXISTS external_id TEXT,
  ADD COLUMN IF NOT EXISTS level TEXT,
  ADD COLUMN IF NOT EXISTS mechanic TEXT,
  ADD COLUMN IF NOT EXISTS force TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_exercises_external_id
  ON public.exercises (external_id) WHERE external_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_exercises_equipment
  ON public.exercises (equipment);
CREATE INDEX IF NOT EXISTS idx_exercises_category
  ON public.exercises (category);

-- 3. Cardio & recreational activity logs (estimate only, never added to eating budget)
CREATE TABLE IF NOT EXISTS public.cardio_logs (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  day DATE NOT NULL,
  activity_type TEXT NOT NULL CHECK (
    activity_type IN ('walking', 'running', 'cycling', 'swimming', 'yoga', 'sports', 'other')
  ),
  duration_minutes INT NOT NULL CHECK (duration_minutes > 0),
  distance_km NUMERIC(6,2),
  estimated_calories INT NOT NULL DEFAULT 0 CHECK (estimated_calories >= 0),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_cardio_logs_user_day
  ON public.cardio_logs (user_id, day) WHERE deleted_at IS NULL;

ALTER TABLE public.cardio_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own cardio logs"
  ON public.cardio_logs FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
