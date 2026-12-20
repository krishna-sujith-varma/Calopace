-- ====================================================================
-- Calopace Migration 010: Allow 'ai_coach' logging method on food_logs
-- ====================================================================

ALTER TABLE public.food_logs
    DROP CONSTRAINT IF EXISTS food_logs_method_check;

ALTER TABLE public.food_logs
    ADD CONSTRAINT food_logs_method_check
    CHECK (method IN ('manual', 'barcode', 'photo', 'quick_add', 'ai_coach'));
