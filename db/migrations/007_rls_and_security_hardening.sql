-- ====================================================================
-- Calopace Migration 007: Security Hardening (RLS WITH CHECK, Search Path, Anon Revoke)
-- ====================================================================

-- 1. Add explicit WITH CHECK to profiles UPDATE policy & allow 'other' sex
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile"
    ON public.profiles FOR UPDATE
    USING (auth.uid() = id)
    WITH CHECK (auth.uid() = id);

ALTER TABLE public.profiles
    DROP CONSTRAINT IF EXISTS profiles_sex_check;
ALTER TABLE public.profiles
    ADD CONSTRAINT profiles_sex_check CHECK (sex IN ('male', 'female', 'other'));

-- 2. Pin search_path on handle_updated_at() trigger function
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

-- 3. Explicitly revoke anon & PUBLIC privileges on all user tables
DO $$
DECLARE
    tbl TEXT;
BEGIN
    FOREACH tbl IN ARRAY ARRAY[
        'profiles',
        'consents',
        'user_targets',
        'food_logs',
        'water_logs',
        'daily_activity',
        'workout_sessions',
        'set_logs',
        'weight_logs',
        'meal_plans',
        'custom_meals',
        'favorites',
        'entitlements',
        'checkins',
        'ai_usage'
    ]
    LOOP
        EXECUTE format('REVOKE ALL ON TABLE public.%I FROM PUBLIC;', tbl);
        EXECUTE format('REVOKE ALL ON TABLE public.%I FROM anon;', tbl);
    END LOOP;
END $$;

-- 4. Ensure catalog/config tables are strictly read-only for anon and authenticated
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON TABLE public.foods FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON TABLE public.exercises FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON TABLE public.remote_config FROM anon, authenticated;
