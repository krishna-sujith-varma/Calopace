-- ====================================================================
-- Calopace Migration 012: Harden cardio_logs Anon/Public Privileges
-- ====================================================================

REVOKE ALL ON TABLE public.cardio_logs FROM PUBLIC;
REVOKE ALL ON TABLE public.cardio_logs FROM anon;
