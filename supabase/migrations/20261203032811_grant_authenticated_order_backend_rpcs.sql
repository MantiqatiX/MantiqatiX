REVOKE ALL ON FUNCTION public.create_order_backend(
  uuid, character varying, uuid, character varying, uuid, character varying,
  numeric, numeric, numeric, numeric, numeric, character varying,
  text, text, text, jsonb, text, jsonb
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_order_backend(
  uuid, character varying, uuid, character varying, uuid, character varying,
  numeric, numeric, numeric, numeric, numeric, character varying,
  text, text, text, jsonb, text, jsonb
) TO authenticated;

REVOKE ALL ON FUNCTION public.update_order_status_backend(
  uuid, character varying, uuid, character varying, text
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_order_status_backend(
  uuid, character varying, uuid, character varying, text
) TO authenticated;