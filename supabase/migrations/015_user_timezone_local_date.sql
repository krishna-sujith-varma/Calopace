-- Migration 015: Add user timezone column (default Asia/Kolkata) and recompute
-- local_date using the user's own timezone (never UTC).

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata';

UPDATE public.food_logs AS t
  SET local_date = COALESCE(
    t.day,
    (t.created_at AT TIME ZONE COALESCE(NULLIF(p.timezone, ''), 'Asia/Kolkata'))::date
  )
  FROM public.profiles AS p
  WHERE t.user_id = p.id;

UPDATE public.food_logs
  SET local_date = COALESCE(day, (created_at AT TIME ZONE 'Asia/Kolkata')::date)
  WHERE local_date IS NULL;

UPDATE public.water_logs AS t
  SET local_date = COALESCE(
    t.day,
    (t.created_at AT TIME ZONE COALESCE(NULLIF(p.timezone, ''), 'Asia/Kolkata'))::date
  )
  FROM public.profiles AS p
  WHERE t.user_id = p.id;

UPDATE public.water_logs
  SET local_date = COALESCE(day, (created_at AT TIME ZONE 'Asia/Kolkata')::date)
  WHERE local_date IS NULL;

UPDATE public.weight_logs AS t
  SET local_date = COALESCE(
    t.day,
    (t.created_at AT TIME ZONE COALESCE(NULLIF(p.timezone, ''), 'Asia/Kolkata'))::date
  )
  FROM public.profiles AS p
  WHERE t.user_id = p.id;

UPDATE public.weight_logs
  SET local_date = COALESCE(day, (created_at AT TIME ZONE 'Asia/Kolkata')::date)
  WHERE local_date IS NULL;

UPDATE public.workout_sessions AS t
  SET local_date = (t.started_at AT TIME ZONE COALESCE(NULLIF(p.timezone, ''), 'Asia/Kolkata'))::date
  FROM public.profiles AS p
  WHERE t.user_id = p.id;

UPDATE public.workout_sessions
  SET local_date = (started_at AT TIME ZONE 'Asia/Kolkata')::date
  WHERE local_date IS NULL;

UPDATE public.cardio_logs AS t
  SET local_date = COALESCE(
    t.day,
    (t.created_at AT TIME ZONE COALESCE(NULLIF(p.timezone, ''), 'Asia/Kolkata'))::date
  )
  FROM public.profiles AS p
  WHERE t.user_id = p.id;

UPDATE public.cardio_logs
  SET local_date = COALESCE(day, (created_at AT TIME ZONE 'Asia/Kolkata')::date)
  WHERE local_date IS NULL;

UPDATE public.checkins AS t
  SET local_date = (t.created_at AT TIME ZONE COALESCE(NULLIF(p.timezone, ''), 'Asia/Kolkata'))::date
  FROM public.profiles AS p
  WHERE t.user_id = p.id;

UPDATE public.checkins
  SET local_date = (created_at AT TIME ZONE 'Asia/Kolkata')::date
  WHERE local_date IS NULL;
