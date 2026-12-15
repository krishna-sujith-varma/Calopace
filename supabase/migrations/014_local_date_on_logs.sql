-- Migration 014: Store explicit local_date (YYYY-MM-DD) on all user log tables
-- so travel and time-zone changes never shift historical entries.

ALTER TABLE public.food_logs
  ADD COLUMN IF NOT EXISTS local_date DATE;
UPDATE public.food_logs
  SET local_date = COALESCE(day, (created_at AT TIME ZONE 'UTC')::date)
  WHERE local_date IS NULL;

ALTER TABLE public.water_logs
  ADD COLUMN IF NOT EXISTS local_date DATE;
UPDATE public.water_logs
  SET local_date = COALESCE(day, (created_at AT TIME ZONE 'UTC')::date)
  WHERE local_date IS NULL;

ALTER TABLE public.weight_logs
  ADD COLUMN IF NOT EXISTS local_date DATE;
UPDATE public.weight_logs
  SET local_date = COALESCE(day, (created_at AT TIME ZONE 'UTC')::date)
  WHERE local_date IS NULL;

ALTER TABLE public.workout_sessions
  ADD COLUMN IF NOT EXISTS local_date DATE;
UPDATE public.workout_sessions
  SET local_date = COALESCE(local_date, (started_at AT TIME ZONE 'UTC')::date)
  WHERE local_date IS NULL;

ALTER TABLE public.cardio_logs
  ADD COLUMN IF NOT EXISTS local_date DATE;
UPDATE public.cardio_logs
  SET local_date = COALESCE(day, (created_at AT TIME ZONE 'UTC')::date)
  WHERE local_date IS NULL;

ALTER TABLE public.checkins
  ADD COLUMN IF NOT EXISTS local_date DATE;
UPDATE public.checkins
  SET local_date = COALESCE(local_date, (created_at AT TIME ZONE 'UTC')::date)
  WHERE local_date IS NULL;

CREATE INDEX IF NOT EXISTS idx_food_logs_user_local_date
  ON public.food_logs (user_id, local_date);
CREATE INDEX IF NOT EXISTS idx_workout_sessions_user_local_date
  ON public.workout_sessions (user_id, local_date);
