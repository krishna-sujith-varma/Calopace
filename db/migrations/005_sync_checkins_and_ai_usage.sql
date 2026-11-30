-- ====================================================================
-- Calopace Migration 005: Sync Columns, Waist Baseline, Check-ins & AI Usage
-- ====================================================================

-- 1. Add baseline waist tracking on profiles
ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS waist_cm NUMERIC(5,2);

-- 2. Complete updated_at / deleted_at offline sync columns on all user tables
ALTER TABLE public.consents
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

ALTER TABLE public.user_targets
    ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

ALTER TABLE public.daily_activity
    ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

ALTER TABLE public.favorites
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

ALTER TABLE public.entitlements
    ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

-- 3. Weekly Check-ins table (Weight, Waist, Ratings, Deterministic Adaptation History)
CREATE TABLE IF NOT EXISTS public.checkins (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    day DATE NOT NULL,
    weight_kg NUMERIC(5,2),
    waist_cm NUMERIC(5,2),
    energy_rating INT NOT NULL CHECK (energy_rating BETWEEN 1 AND 5),
    hunger_rating INT NOT NULL CHECK (hunger_rating BETWEEN 1 AND 5),
    soreness_rating INT NOT NULL CHECK (soreness_rating BETWEEN 1 AND 5),
    adherence_percent INT NOT NULL CHECK (adherence_percent BETWEEN 0 AND 100),
    previous_calories INT,
    proposed_calories INT,
    accepted BOOLEAN NOT NULL DEFAULT FALSE,
    reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_checkins_user_day
    ON public.checkins (user_id, day) WHERE deleted_at IS NULL;

ALTER TABLE public.checkins ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own checkins"
    ON public.checkins FOR ALL
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- 4. AI Usage table (Per-user quota metering for photo_scan and ai_coach)
CREATE TABLE IF NOT EXISTS public.ai_usage (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    feature TEXT NOT NULL CHECK (feature IN ('photo_scan', 'ai_coach')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_ai_usage_user_feature_created
    ON public.ai_usage (user_id, feature, created_at DESC) WHERE deleted_at IS NULL;

ALTER TABLE public.ai_usage ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own ai usage"
    ON public.ai_usage FOR SELECT
    USING (auth.uid() = user_id);

-- 5. Shared updated_at maintenance trigger across synced tables
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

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
        EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_updated_at ON public.%I;', tbl, tbl);
        EXECUTE format(
            'CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();',
            tbl,
            tbl
        );
    END LOOP;
END $$;
