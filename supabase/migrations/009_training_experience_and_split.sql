-- ====================================================================
-- Calopace Migration 009: Training Experience, Session Length, Equipment & Split
-- ====================================================================

ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS training_experience TEXT NOT NULL DEFAULT 'beginner'
        CHECK (training_experience IN ('beginner', 'intermediate', 'advanced')),
    ADD COLUMN IF NOT EXISTS session_minutes INT NOT NULL DEFAULT 60
        CHECK (session_minutes BETWEEN 15 AND 180),
    ADD COLUMN IF NOT EXISTS equipment TEXT[] NOT NULL DEFAULT '{}',
    ADD COLUMN IF NOT EXISTS selected_split TEXT NOT NULL DEFAULT 'full_body'
        CHECK (selected_split IN ('full_body', 'upper_lower', 'ppl', 'bro', 'ppl_ul'));
