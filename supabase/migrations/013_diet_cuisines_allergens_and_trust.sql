-- ====================================================================
-- Calopace Migration 013: Global Diet/Cuisines/Allergens, Weight Unit & Food Trust
-- ====================================================================

-- 1. Global personalization fields on public.profiles
-- NOTE: country_code is strictly nullable (derived at runtime from device region; NO 'IN' default)
ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS country_code TEXT,
    ADD COLUMN IF NOT EXISTS diet_type TEXT
        CHECK (diet_type IS NULL OR diet_type IN ('veg', 'eggetarian', 'non_veg', 'vegan', 'jain', 'halal', 'kosher', 'pescatarian')),
    ADD COLUMN IF NOT EXISTS halal_preference BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS kosher_preference BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS cuisines TEXT[] NOT NULL DEFAULT '{}',
    ADD COLUMN IF NOT EXISTS allergens TEXT[] NOT NULL DEFAULT '{}',
    ADD COLUMN IF NOT EXISTS weight_unit TEXT NOT NULL DEFAULT 'kg'
        CHECK (weight_unit IN ('kg', 'lb'));

-- 2. Explicit 5-level trust model on public.foods (verified, recipe, package, user, estimate)
-- Public catalog (foods) remains strictly read-only to clients per Migration 007.
ALTER TABLE public.foods
    ADD COLUMN IF NOT EXISTS trust_level TEXT NOT NULL DEFAULT 'verified'
        CHECK (trust_level IN ('verified', 'recipe', 'package', 'user', 'estimate'));

UPDATE public.foods
SET trust_level = CASE
    WHEN source = 'usda' AND is_verified = TRUE THEN 'verified'
    WHEN source = 'openfoodfacts' THEN 'package'
    WHEN source = 'custom' THEN 'user'
    ELSE 'verified'
END;

CREATE INDEX IF NOT EXISTS idx_foods_trust_level ON public.foods (trust_level);

-- 3. Private per-user custom foods table (user trust_level ONLY; NEVER shared publicly)
CREATE TABLE IF NOT EXISTS public.user_foods (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    calories NUMERIC(7,2) NOT NULL CHECK (calories >= 0 AND calories <= 920),
    protein_g NUMERIC(6,2) NOT NULL CHECK (protein_g >= 0 AND protein_g <= 100),
    carbs_g NUMERIC(6,2) NOT NULL CHECK (carbs_g >= 0 AND carbs_g <= 100),
    fat_g NUMERIC(6,2) NOT NULL CHECK (fat_g >= 0 AND fat_g <= 100),
    fiber_g NUMERIC(6,2) NOT NULL DEFAULT 0 CHECK (fiber_g >= 0 AND fiber_g <= 100),
    serving_size NUMERIC(7,2) NOT NULL DEFAULT 100 CHECK (serving_size > 0),
    serving_unit TEXT NOT NULL DEFAULT 'g',
    cooking_state TEXT NOT NULL DEFAULT 'as_is' CHECK (cooking_state IN ('cooked', 'raw', 'as_is')),
    allergens TEXT[] NOT NULL DEFAULT '{}',
    trust_level TEXT NOT NULL DEFAULT 'user' CHECK (trust_level = 'user'),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_user_foods_user_active
    ON public.user_foods (user_id) WHERE deleted_at IS NULL;

ALTER TABLE public.user_foods ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own private user foods only"
    ON public.user_foods FOR ALL
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

REVOKE ALL ON TABLE public.user_foods FROM PUBLIC;
REVOKE ALL ON TABLE public.user_foods FROM anon;
