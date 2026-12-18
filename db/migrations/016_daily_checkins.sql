-- ====================================================================
-- Calopace Migration 016: Daily Check-ins Table + RLS + Sync Triggers
-- ====================================================================

CREATE TABLE IF NOT EXISTS public.daily_checkins (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    local_date DATE NOT NULL,
    energy_level TEXT NOT NULL CHECK (energy_level IN ('low', 'ok', 'high')),
    hunger_level TEXT NOT NULL CHECK (hunger_level IN ('low', 'normal', 'high')),
    soreness_level TEXT NOT NULL CHECK (soreness_level IN ('none', 'some', 'high')),
    sleep_quality TEXT CHECK (sleep_quality IN ('poor', 'ok', 'good')),
    skipped BOOLEAN NOT NULL DEFAULT FALSE,
    training_volume_reduction_percent INT NOT NULL DEFAULT 0 CHECK (training_volume_reduction_percent BETWEEN 0 AND 30),
    training_adjustment_reason TEXT,
    baseline_calories INT,
    adjusted_calories INT,
    calorie_delta INT NOT NULL DEFAULT 0,
    calorie_flex_undone BOOLEAN NOT NULL DEFAULT FALSE,
    calorie_adjustment_reason TEXT,
    suggest_weekly_increase BOOLEAN NOT NULL DEFAULT FALSE,
    suggested_weekly_increase_kcal INT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_daily_checkins_user_date
    ON public.daily_checkins (user_id, local_date DESC) WHERE deleted_at IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_daily_checkins_unique_user_date
    ON public.daily_checkins (user_id, local_date) WHERE deleted_at IS NULL;

ALTER TABLE public.daily_checkins ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.daily_checkins FROM PUBLIC;
REVOKE ALL ON TABLE public.daily_checkins FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.daily_checkins TO authenticated;

CREATE POLICY "Users can manage own daily checkins"
    ON public.daily_checkins FOR ALL
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

DROP TRIGGER IF EXISTS trg_daily_checkins_updated_at ON public.daily_checkins;
CREATE TRIGGER trg_daily_checkins_updated_at
    BEFORE UPDATE ON public.daily_checkins
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
