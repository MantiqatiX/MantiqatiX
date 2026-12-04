alter function public.mark_notifications_read_backend(character varying)
  set search_path = public, pg_temp;
revoke execute on function public.mark_notifications_read_backend(character varying) from public, anon, authenticated;
grant execute on function public.mark_notifications_read_backend(character varying) to authenticated;