-- PROPOSAL ONLY — NOT A PRODUCTION MIGRATION.
-- 2026-12-04: Replace broad tenant-role authorization on platform-wide MantiGO
-- operations with the authoritative private platform-admin registry.
-- Review callers and test in an isolated Supabase branch before promotion.

create or replace function public.expire_stale_mantigo_rides_backend(
  p_admin_user_id uuid,
  p_age_minutes integer default 30
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_count integer := 0;
  v_ride record;
begin
  if p_admin_user_id is null or p_admin_user_id <> auth.uid() then
    raise exception 'USER_CONTEXT_MISMATCH';
  end if;

  if not public.mnty_is_registered_platform_admin() then
    raise exception 'PLATFORM_ADMIN_REQUIRED';
  end if;

  if p_age_minutes is null or p_age_minutes < 1 or p_age_minutes > 10080 then
    raise exception 'INVALID_EXPIRATION_WINDOW';
  end if;

  for v_ride in
    select id, customer_id, status, updated_at
    from public.mantigo_rides
    where status in ('OPEN', 'OPEN_FOR_BIDS')
      and updated_at < now() - make_interval(mins => p_age_minutes)
    for update skip locked
  loop
    update public.mantigo_rides
    set status = 'EXPIRED', updated_at = now()
    where id = v_ride.id and status = v_ride.status;

    if found then
      v_count := v_count + 1;

      insert into public.audit_logs(
        id, tenant_id, actor_user_id, action, entity_type, entity_id,
        old_values, new_values, result
      )
      values (
        'AUD-MG-' || replace(gen_random_uuid()::text, '-', ''),
        'MNTY-PLATFORM', p_admin_user_id, 'MANTIGO_RIDE_EXPIRED',
        'MANTIGO_RIDE', v_ride.id,
        jsonb_build_object('status', v_ride.status, 'updated_at', v_ride.updated_at),
        jsonb_build_object('status', 'EXPIRED', 'reason', 'STALE_REQUEST'),
        'SUCCESS'
      );

      begin
        insert into public.notifications(
          id, tenant_id, user_id, type, title, body, entity_type, entity_id
        )
        values (
          'NTF-' || replace(gen_random_uuid()::text, '-', ''),
          'MNTY-PLATFORM', v_ride.customer_id, 'MANTIGO_EXPIRED',
          'انتهى طلب الرحلة',
          'انتهت مدة طلب الرحلة لعدم اكتمال المطابقة. يمكنك إنشاء طلب جديد.',
          'MANTIGO_RIDE', v_ride.id
        );
      exception when others then
        insert into public.audit_logs(
          id, tenant_id, actor_user_id, action, entity_type, entity_id,
          old_values, new_values, result
        )
        values (
          'AUD-MG-' || replace(gen_random_uuid()::text, '-', ''),
          'MNTY-PLATFORM', p_admin_user_id, 'MANTIGO_NOTIFICATION_FAILED',
          'MANTIGO_RIDE', v_ride.id, '{}'::jsonb,
          jsonb_build_object('notification_type', 'MANTIGO_EXPIRED', 'error', sqlerrm),
          'PARTIAL'
        );
      end;
    end if;
  end loop;

  return jsonb_build_object('expired_count', v_count, 'age_minutes', p_age_minutes);
end;
$function$;

create or replace function public.get_mantigo_admin_dashboard_backend(
  p_admin_user_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user uuid := auth.uid();
  v_result jsonb;
begin
  if v_user is null or p_admin_user_id is null or v_user <> p_admin_user_id then
    raise exception 'USER_CONTEXT_MISMATCH';
  end if;

  if not public.mnty_is_registered_platform_admin() then
    raise exception 'PLATFORM_ADMIN_REQUIRED';
  end if;

  select jsonb_build_object(
    'rides_total', count(*),
    'open_requests', count(*) filter (where status in ('OPEN', 'OPEN_FOR_BIDS', 'MATCHING')),
    'accepted', count(*) filter (where status = 'ACCEPTED'),
    'arrived', count(*) filter (where status = 'ARRIVED'),
    'started', count(*) filter (where status = 'STARTED'),
    'in_progress', count(*) filter (where status = 'IN_PROGRESS'),
    'completed', count(*) filter (where status = 'COMPLETED'),
    'cancelled', count(*) filter (where status = 'CANCELLED'),
    'failed', count(*) filter (where status = 'FAILED'),
    'show_no', count(*) filter (where status = 'SHOW_NO'),
    'expired', count(*) filter (where status = 'EXPIRED'),
    'revenue', coalesce((
      select sum(gross_amount) from public.mantigo_financial_ledger
    ), 0),
    'commission', coalesce((
      select sum(commission_amount) from public.mantigo_financial_ledger
    ), 0),
    'captain_earnings', coalesce((
      select sum(captain_net_amount) from public.mantigo_financial_ledger
    ), 0),
    'paid', coalesce((
      select sum(gross_amount)
      from public.mantigo_financial_ledger
      where payment_status in ('PAID', 'CASH_CONFIRMED')
    ), 0),
    'unsettled', coalesce((
      select sum(captain_net_amount)
      from public.mantigo_financial_ledger
      where settlement_status in ('READY', 'HELD')
    ), 0)
  )
  into v_result
  from public.mantigo_rides;

  return v_result;
end;
$function$;

-- CREATE OR REPLACE preserves existing ownership and ACL. Before applying,
-- explicitly verify that authenticated EXECUTE remains intentional and that
-- no scheduler/service-role caller depends on the previous broad role guard.
