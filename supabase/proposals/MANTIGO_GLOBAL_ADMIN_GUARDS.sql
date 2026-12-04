-- REVIEW PROPOSAL ONLY — NOT A SUPABASE MIGRATION.
-- Read-back source from MANTIQATIX FINAL, 2026-12-03.
-- Do not apply until the 328-row production migration history is reconciled,
-- a CLI-generated migration is created, and isolated staging tests pass.

-- get_mantigo_admin_dashboard_backend
CREATE OR REPLACE FUNCTION public.get_mantigo_admin_dashboard_backend(p_admin_user_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_user uuid:=auth.uid(); v_result jsonb;
begin
 if v_user is null or p_admin_user_id is null or v_user<>p_admin_user_id then raise exception 'USER_CONTEXT_MISMATCH'; end if;
 if not public.mnty_can_platform_admin() then raise exception 'PLATFORM_ADMIN_REQUIRED'; end if;
 select jsonb_build_object(
  'rides_total',count(*),
  'open_requests',count(*) filter(where status in('OPEN','OPEN_FOR_BIDS','MATCHING')),
  'accepted',count(*) filter(where status='ACCEPTED'),
  'arrived',count(*) filter(where status='ARRIVED'),
  'started',count(*) filter(where status='STARTED'),
  'in_progress',count(*) filter(where status='IN_PROGRESS'),
  'completed',count(*) filter(where status='COMPLETED'),
  'cancelled',count(*) filter(where status='CANCELLED'),
  'failed',count(*) filter(where status='FAILED'),
  'show_no',count(*) filter(where status='SHOW_NO'),
  'expired',count(*) filter(where status='EXPIRED'),
  'revenue',coalesce((select sum(gross_amount) from public.mantigo_financial_ledger),0),
  'commission',coalesce((select sum(commission_amount) from public.mantigo_financial_ledger),0),
  'captain_earnings',coalesce((select sum(captain_net_amount) from public.mantigo_financial_ledger),0),
  'paid',coalesce((select sum(gross_amount) from public.mantigo_financial_ledger where payment_status in('PAID','CASH_CONFIRMED')),0),
  'unsettled',coalesce((select sum(captain_net_amount) from public.mantigo_financial_ledger where settlement_status in('READY','HELD')),0)
 ) into v_result from public.mantigo_rides;
 return v_result;
end $function$;

REVOKE ALL ON FUNCTION public.get_mantigo_admin_dashboard_backend(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_mantigo_admin_dashboard_backend(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.get_mantigo_admin_dashboard_backend(uuid) TO authenticated;

-- get_mantigo_admin_financial_report_backend
CREATE OR REPLACE FUNCTION public.get_mantigo_admin_financial_report_backend(p_admin_user_id uuid, p_from timestamp with time zone DEFAULT NULL::timestamp with time zone, p_to timestamp with time zone DEFAULT NULL::timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_auth uuid:=auth.uid();
  v_from timestamptz:=coalesce(p_from,'epoch'::timestamptz);
  v_to timestamptz:=coalesce(p_to,'infinity'::timestamptz);
  v_ledger jsonb;
begin
  if v_auth is null or v_auth<>p_admin_user_id then raise exception 'AUTH_REQUIRED'; end if;
  if not public.mnty_can_platform_admin() then
    raise exception 'PLATFORM_ADMIN_REQUIRED';
  end if;
  if p_from is not null and p_to is not null and p_to<=p_from then
    raise exception 'INVALID_FINANCIAL_REPORT_RANGE';
  end if;

  select jsonb_build_object(
    'ledger_count',count(*),
    'gross',coalesce(sum(l.gross_amount),0),
    'commission',coalesce(sum(l.commission_amount),0),
    'captain_amount',coalesce(sum(l.captain_net_amount),0),
    'paid_count',count(*) filter(where l.payment_status in ('PAID','CASH_CONFIRMED')),
    'paid_amount',coalesce(sum(l.gross_amount) filter(where l.payment_status in ('PAID','CASH_CONFIRMED')),0),
    'settled_count',count(*) filter(where l.settlement_status='SETTLED'),
    'settled_amount',coalesce(sum(l.captain_net_amount) filter(where l.settlement_status='SETTLED'),0),
    'unsettled_count',count(*) filter(where l.settlement_status is distinct from 'SETTLED'),
    'unsettled_amount',coalesce(sum(l.captain_net_amount) filter(where l.settlement_status is distinct from 'SETTLED'),0),
    'from',v_from,'to',v_to
  ) into v_ledger
  from public.mantigo_financial_ledger l
  where l.created_at>=v_from and l.created_at<v_to;

  return v_ledger;
end;
$function$;

REVOKE ALL ON FUNCTION public.get_mantigo_admin_financial_report_backend(uuid,timestamp with time zone,timestamp with time zone) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_mantigo_admin_financial_report_backend(uuid,timestamp with time zone,timestamp with time zone) FROM anon;
GRANT EXECUTE ON FUNCTION public.get_mantigo_admin_financial_report_backend(uuid,timestamp with time zone,timestamp with time zone) TO authenticated;

-- expire_stale_mantigo_rides_backend
CREATE OR REPLACE FUNCTION public.expire_stale_mantigo_rides_backend(p_admin_user_id uuid, p_age_minutes integer DEFAULT 30)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_count integer:=0; v_ride record;
begin
 if p_admin_user_id is null or p_admin_user_id<>auth.uid() then raise exception 'USER_CONTEXT_MISMATCH'; end if;
 if not public.mnty_can_platform_admin() then raise exception 'PLATFORM_ADMIN_REQUIRED'; end if;
 if p_age_minutes is null or p_age_minutes<1 or p_age_minutes>10080 then raise exception 'INVALID_EXPIRATION_WINDOW'; end if;
 for v_ride in
   select id,customer_id,status,updated_at from public.mantigo_rides
   where status in ('OPEN','OPEN_FOR_BIDS') and updated_at < now() - make_interval(mins=>p_age_minutes)
   for update skip locked
 loop
   update public.mantigo_rides set status='EXPIRED',updated_at=now() where id=v_ride.id and status=v_ride.status;
   if found then
     v_count:=v_count+1;
     insert into public.audit_logs(id,tenant_id,actor_user_id,action,entity_type,entity_id,old_values,new_values,result)
     values('AUD-MG-'||replace(gen_random_uuid()::text,'-',''),'MNTY-PLATFORM',p_admin_user_id,'MANTIGO_RIDE_EXPIRED','MANTIGO_RIDE',v_ride.id,jsonb_build_object('status',v_ride.status,'updated_at',v_ride.updated_at),jsonb_build_object('status','EXPIRED','reason','STALE_REQUEST'), 'SUCCESS');
     begin
       insert into public.notifications(id,tenant_id,user_id,type,title,body,entity_type,entity_id)
       values('NTF-'||replace(gen_random_uuid()::text,'-',''),'MNTY-PLATFORM',v_ride.customer_id,'MANTIGO_EXPIRED','انتهى طلب الرحلة','انتهت مدة طلب الرحلة لعدم اكتمال المطابقة. يمكنك إنشاء طلب جديد.','MANTIGO_RIDE',v_ride.id);
     exception when others then
       insert into public.audit_logs(id,tenant_id,actor_user_id,action,entity_type,entity_id,old_values,new_values,result)
       values('AUD-MG-'||replace(gen_random_uuid()::text,'-',''),'MNTY-PLATFORM',p_admin_user_id,'MANTIGO_NOTIFICATION_FAILED','MANTIGO_RIDE',v_ride.id,'{}'::jsonb,jsonb_build_object('notification_type','MANTIGO_EXPIRED','error',sqlerrm),'PARTIAL');
     end;
   end if;
 end loop;
 return jsonb_build_object('expired_count',v_count,'age_minutes',p_age_minutes);
end $function$;

REVOKE ALL ON FUNCTION public.expire_stale_mantigo_rides_backend(uuid,integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.expire_stale_mantigo_rides_backend(uuid,integer) FROM anon;
GRANT EXECUTE ON FUNCTION public.expire_stale_mantigo_rides_backend(uuid,integer) TO authenticated;

-- settle_mantigo_captain_backend
CREATE OR REPLACE FUNCTION public.settle_mantigo_captain_backend(p_admin_user_id uuid, p_ride_id text, p_channel text DEFAULT 'BANK_TRANSFER'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_f public.mantigo_financial_ledger%rowtype; v_ride_status text; v_result jsonb;
begin
  if p_admin_user_id is null or p_admin_user_id<>auth.uid() then raise exception 'USER_CONTEXT_MISMATCH'; end if;
  if not public.mnty_can_platform_admin() then raise exception 'PLATFORM_ADMIN_REQUIRED'; end if;
  select status into v_ride_status from public.mantigo_rides where id=p_ride_id;
  if v_ride_status is null then raise exception 'RIDE_NOT_FOUND'; end if;
  if v_ride_status<>'COMPLETED' then raise exception 'RIDE_NOT_COMPLETED'; end if;
  select * into v_f from public.mantigo_financial_ledger where ride_id=p_ride_id for update;
  if not found then raise exception 'FINANCIAL_RECORD_NOT_FOUND'; end if;
  if v_f.payment_status not in ('PAID','CASH_CONFIRMED') then raise exception 'PAYMENT_NOT_CONFIRMED'; end if;
  if v_f.settlement_status='SETTLED' then return jsonb_build_object('ride_id',p_ride_id,'settlement_status','SETTLED','settlement_reference',v_f.settlement_reference,'idempotent',true); end if;
  if v_f.commission_rate is null then raise exception 'COMMISSION_NOT_LOCKED'; end if;
  v_result:=public.create_settlement_and_post_journal('MGO-SET-'||p_ride_id,'MNTY-PLATFORM','PARTNER',v_f.captain_id::text,v_f.gross_amount,v_f.commission_amount,v_f.captain_net_amount,0,coalesce(nullif(trim(p_channel),''),'BANK_TRANSFER'),p_ride_id,null,'MantiGO captain settlement for ride '||p_ride_id,p_admin_user_id);
  update public.mantigo_financial_ledger set settlement_status='SETTLED',settlement_reference='MGO-SET-'||p_ride_id,updated_at=now() where ride_id=p_ride_id;
  insert into public.audit_logs(id,tenant_id,actor_user_id,action,entity_type,entity_id,old_values,new_values,result)
  values('AUD-MG-'||replace(gen_random_uuid()::text,'-',''),'MNTY-PLATFORM',p_admin_user_id,'MANTIGO_CAPTAIN_SETTLED','MANTIGO_FINANCIAL',v_f.id,jsonb_build_object('settlement_status',v_f.settlement_status),jsonb_build_object('settlement_status','SETTLED','settlement_reference','MGO-SET-'||p_ride_id,'provider_result',v_result),'SUCCESS');
  begin
    insert into public.notifications(id,tenant_id,user_id,type,title,body,entity_type,entity_id)
    values('NTF-'||replace(gen_random_uuid()::text,'-',''),'MNTY-PLATFORM',v_f.captain_id,'MANTIGO_SETTLEMENT','تمت التسوية','تمت تسوية مستحقاتك عن رحلة MantiGO بنجاح.','MANTIGO_RIDE',p_ride_id);
  exception when others then
    insert into public.audit_logs(id,tenant_id,actor_user_id,action,entity_type,entity_id,old_values,new_values,result)
    values('AUD-MG-'||replace(gen_random_uuid()::text,'-',''),'MNTY-PLATFORM',p_admin_user_id,'MANTIGO_NOTIFICATION_FAILED','MANTIGO_RIDE',p_ride_id,'{}'::jsonb,jsonb_build_object('notification_type','MANTIGO_SETTLEMENT','error',sqlerrm),'PARTIAL');
  end;
  return jsonb_build_object('ride_id',p_ride_id,'settlement_status','SETTLED','settlement_reference','MGO-SET-'||p_ride_id,'provider_result',v_result,'idempotent',false);
end $function$;

REVOKE ALL ON FUNCTION public.settle_mantigo_captain_backend(uuid,text,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.settle_mantigo_captain_backend(uuid,text,text) FROM anon;
GRANT EXECUTE ON FUNCTION public.settle_mantigo_captain_backend(uuid,text,text) TO authenticated;

-- list_open_mantigo_rides_backend
CREATE OR REPLACE FUNCTION public.list_open_mantigo_rides_backend(p_user_id uuid)
 RETURNS TABLE(id text, customer_name text, vehicle_category text, ride_type text, pickup_location text, destination_location text, proposed_price numeric, note text, status text, created_at timestamp with time zone, bid_count bigint)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if p_user_id is null or p_user_id<>auth.uid() then raise exception 'USER_CONTEXT_MISMATCH'; end if;
 if not exists (
   select 1
   from public.mantigo_captain_profiles c
   where c.captain_id=p_user_id
     and c.status='ACTIVE'
     and c.verification_status='VERIFIED'
     and c.availability_status='AVAILABLE'
 ) then
   raise exception 'VERIFIED_AVAILABLE_CAPTAIN_REQUIRED';
 end if;
 return query
 select r.id,r.customer_name,r.vehicle_category,r.ride_type,
        r.pickup_location,r.destination_location,r.proposed_price,r.note,r.status,r.created_at,
        count(b.id)::bigint
 from public.mantigo_rides r
 left join public.mantigo_bids b on b.ride_id=r.id and b.status='OFFERED'
 where r.status in ('OPEN','OPEN_FOR_BIDS') and r.customer_id<>p_user_id
 group by r.id
 order by r.created_at desc
 limit 100;
end $function$;

REVOKE ALL ON FUNCTION public.list_open_mantigo_rides_backend(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.list_open_mantigo_rides_backend(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.list_open_mantigo_rides_backend(uuid) TO authenticated;
