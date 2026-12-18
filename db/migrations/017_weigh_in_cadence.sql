-- ====================================================================
-- Calopace Migration 017: Weigh-in Cadence & Reminder Preferences on Profiles
-- ====================================================================

ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS weigh_in_frequency TEXT NOT NULL DEFAULT 'weekly'
        CHECK (weigh_in_frequency IN ('daily', 'weekly', 'monthly', 'when_remember')),
    ADD COLUMN IF NOT EXISTS weigh_in_day INT NOT NULL DEFAULT 1
        CHECK (weigh_in_day BETWEEN 0 AND 31),
    ADD COLUMN IF NOT EXISTS weigh_in_time TEXT NOT NULL DEFAULT '07:30'
        CHECK (weigh_in_time ~ '^(?:[01]\d|2[0-3]):[0-5]\d$'),
    ADD COLUMN IF NOT EXISTS reminder_enabled BOOLEAN NOT NULL DEFAULT FALSE;
