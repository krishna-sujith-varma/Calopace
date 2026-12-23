-- ====================================================================
-- Calopace Migration 008: Nullable Blocked Targets & Persisted Safety Flags
-- ====================================================================

-- 1. Make calorie & macro columns nullable on user_targets and record screening outcome
ALTER TABLE public.user_targets
    ALTER COLUMN calories DROP NOT NULL,
    ALTER COLUMN protein_grams DROP NOT NULL,
    ALTER COLUMN carbs_grams DROP NOT NULL,
    ALTER COLUMN fat_grams DROP NOT NULL;

ALTER TABLE public.user_targets
    ADD COLUMN IF NOT EXISTS screening_status TEXT NOT NULL DEFAULT 'ok'
        CHECK (screening_status IN ('ok', 'caution', 'blocked')),
    ADD COLUMN IF NOT EXISTS screening_reasons TEXT[] NOT NULL DEFAULT '{}';

-- Normalize any pre-existing zero-calorie blocked placeholder rows before enforcing constraint
UPDATE public.user_targets
SET
    calories = NULL,
    protein_grams = NULL,
    carbs_grams = NULL,
    fat_grams = NULL,
    screening_status = 'blocked',
    screening_reasons = CASE
        WHEN cardinality(screening_reasons) = 0 THEN ARRAY['clinical_block']
        ELSE screening_reasons
    END
WHERE calories IS NOT NULL AND calories <= 0;

ALTER TABLE public.user_targets
    DROP CONSTRAINT IF EXISTS user_targets_blocked_null_targets;

ALTER TABLE public.user_targets
    ADD CONSTRAINT user_targets_blocked_null_targets CHECK (
        (
            screening_status = 'blocked'
            AND calories IS NULL
            AND protein_grams IS NULL
            AND carbs_grams IS NULL
            AND fat_grams IS NULL
        )
        OR
        (
            screening_status IN ('ok', 'caution')
            AND calories IS NOT NULL
            AND calories > 0
            AND protein_grams IS NOT NULL
            AND protein_grams >= 0
            AND carbs_grams IS NOT NULL
            AND carbs_grams >= 0
            AND fat_grams IS NOT NULL
            AND fat_grams >= 0
        )
    );

-- 2. Persist clinical safety screening flags on RLS-protected public.profiles
ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS eating_disorder_history BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS pregnancy_or_nursing BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS medical_conditions TEXT[] NOT NULL DEFAULT '{}',
    ADD COLUMN IF NOT EXISTS injuries TEXT[] NOT NULL DEFAULT '{}';
