-- Review-only proposal. The customer-scoped MantiGO ride RPC currently
-- serializes the complete financial ledger row, including metadata. The
-- MantiGO payment-intent Edge Function stores Paymob client_secret in that
-- metadata. Keep the existing customer ownership guard and JSON contract,
-- but omit internal provider metadata from the customer-facing payload.
BEGIN;
CREATE OR REPLACE FUNCTION public.list_mantigo_customer_rides_backend(
  p_user_id uuid,
  p_ride_id text DEFAULT NULL::text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_user uuid := auth.uid();
  v_result jsonb;
BEGIN
  IF v_user IS NULL OR p_user_id IS NULL OR v_user <> p_user_id THEN
    RAISE EXCEPTION 'UNAUTHORIZED';
  END IF;

  SELECT coalesce(jsonb_agg(
    jsonb_build_object(
      'ride', to_jsonb(r),
      'bids', coalesce((
        SELECT jsonb_agg(to_jsonb(b) ORDER BY b.created_at ASC)
        FROM public.mantigo_bids b
        WHERE b.ride_id = r.id
      ), '[]'::jsonb),
      'financial', (
        SELECT (to_jsonb(f) - 'metadata')
        FROM public.mantigo_financial_ledger f
        WHERE f.ride_id = r.id
      ),
      'rating', (
        SELECT to_jsonb(rt)
        FROM public.mantigo_ride_ratings rt
        WHERE rt.ride_id = r.id AND rt.customer_id = v_user
        LIMIT 1
      )
    )
    ORDER BY r.created_at DESC
  ), '[]'::jsonb)
  INTO v_result
  FROM public.mantigo_rides r
  WHERE r.customer_id = v_user
    AND (p_ride_id IS NULL OR r.id = p_ride_id);

  RETURN v_result;
END;
$function$;
COMMIT;
