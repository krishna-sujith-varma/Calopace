-- ====================================================================
-- Calopace Migration 006: Atomic AI Quota Enforcement RPC
-- ====================================================================

CREATE OR REPLACE FUNCTION public.consume_ai_quota(
    p_user_id UUID,
    p_feature TEXT,
    p_limit INT,
    p_since TIMESTAMPTZ
)
RETURNS TABLE(allowed BOOLEAN, used_count INT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_used INT;
BEGIN
    IF p_feature NOT IN ('photo_scan', 'ai_coach') THEN
        RAISE EXCEPTION 'Invalid feature: %', p_feature;
    END IF;

    -- Serialize concurrent requests for the same (user_id, feature) pair
    PERFORM pg_advisory_xact_lock(hashtext(p_user_id::TEXT || ':' || p_feature));

    SELECT COUNT(*)::INT
      INTO v_used
      FROM public.ai_usage
     WHERE user_id = p_user_id
       AND feature = p_feature
       AND deleted_at IS NULL
       AND created_at >= p_since;

    IF p_limit IS NOT NULL AND v_used >= p_limit THEN
        RETURN QUERY SELECT FALSE, v_used;
        RETURN;
    END IF;

    INSERT INTO public.ai_usage (user_id, feature)
    VALUES (p_user_id, p_feature);

    RETURN QUERY SELECT TRUE, v_used + 1;
END;
$$;

REVOKE ALL ON FUNCTION public.consume_ai_quota(UUID, TEXT, INT, TIMESTAMPTZ) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.consume_ai_quota(UUID, TEXT, INT, TIMESTAMPTZ) FROM anon;
REVOKE ALL ON FUNCTION public.consume_ai_quota(UUID, TEXT, INT, TIMESTAMPTZ) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.consume_ai_quota(UUID, TEXT, INT, TIMESTAMPTZ) TO service_role;
