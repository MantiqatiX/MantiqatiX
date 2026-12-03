-- REVIEW PROPOSAL ONLY — NOT A SUPABASE MIGRATION.
-- Generated from live Production read-back on 2026-12-04.
-- Preserves function bodies and ACLs; changes only SECURITY DEFINER search_path.
-- Production application is blocked pending migration-history reconciliation and staging tests.

-- admin_create_global_ad
CREATE OR REPLACE FUNCTION public.admin_create_global_ad(p_title character varying, p_creative_url text, p_target_url text DEFAULT NULL::text, p_start_at timestamp with time zone DEFAULT NULL::timestamp with time zone, p_end_at timestamp with time zone DEFAULT NULL::timestamp with time zone)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_id uuid;
begin
  if not public.mnty_can_platform_admin() then
    raise exception 'ADMIN_REQUIRED';
  end if;
  if coalesce(trim(p_title),'')='' or coalesce(trim(p_creative_url),'')='' then
    raise exception 'TITLE_AND_CREATIVE_REQUIRED';
  end if;
  insert into public.platform_global_advertisements(title,creative_url,target_url,status,approval_status,start_at,end_at,created_by)
  values(trim(p_title),trim(p_creative_url),nullif(trim(p_target_url),''),'ACTIVE','APPROVED',p_start_at,p_end_at,auth.uid())
  returning id into v_id;
  return v_id;
end;
$function$;

REVOKE ALL ON FUNCTION public.admin_create_global_ad(character varying,text,text,timestamp with time zone,timestamp with time zone) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_create_global_ad(character varying,text,text,timestamp with time zone,timestamp with time zone) FROM anon;
GRANT EXECUTE ON FUNCTION public.admin_create_global_ad(character varying,text,text,timestamp with time zone,timestamp with time zone) TO authenticated;

-- fulfill_digital_page_publish
CREATE OR REPLACE FUNCTION public.fulfill_digital_page_publish(p_actor_user_id uuid, p_order_id uuid, p_page_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_order public.digital_page_orders%rowtype; v_page public.digital_pages%rowtype;
begin
  if p_actor_user_id is null or p_actor_user_id <> auth.uid() then raise exception 'USER_CONTEXT_MISMATCH'; end if;
  if not public.mnty_can_platform_admin() then raise exception 'PLATFORM_ADMIN_REQUIRED'; end if;
  select * into v_order from public.digital_page_orders where id=p_order_id for update;
  if not found then raise exception 'DIGITAL_PAGE_ORDER_NOT_FOUND'; end if;
  if v_order.payment_status <> 'PAID' then raise exception 'PAYMENT_REQUIRED'; end if;
  if v_order.fulfillment_status not in ('REQUESTED','IN_REVIEW','IN_PROGRESS') and v_order.fulfillment_status <> 'PUBLISHED' then raise exception 'INVALID_FULFILLMENT_STATE'; end if;
  select * into v_page from public.digital_pages where id=p_page_id for update;
  if not found then raise exception 'DIGITAL_PAGE_NOT_FOUND'; end if;
  if v_page.created_by <> v_order.user_id then raise exception 'PAGE_OWNER_MISMATCH'; end if;
  if v_page.page_type <> v_order.page_type then raise exception 'PAGE_TYPE_MISMATCH'; end if;
  if v_order.target_business_id is not null and v_page.business_id is distinct from v_order.target_business_id then raise exception 'BUSINESS_SCOPE_MISMATCH'; end if;
  if v_order.page_type = 'MENU' and (v_order.target_business_id is null or v_page.business_id is distinct from v_order.target_business_id) then raise exception 'MENU_BUSINESS_SCOPE_REQUIRED'; end if;
  if v_page.digital_page_order_id is not null and v_page.digital_page_order_id <> v_order.id then raise exception 'PAGE_ALREADY_LINKED_TO_DIFFERENT_ORDER'; end if;
  if v_page.status = 'PUBLISHED' then
    if v_page.digital_page_order_id = v_order.id and v_order.fulfillment_status = 'PUBLISHED' then
      return jsonb_build_object('page_id',v_page.id,'order_id',v_order.id,'status','PUBLISHED','replayed',true);
    end if;
    raise exception 'PUBLISHED_PAGE_NOT_LINKED_TO_ORDER';
  end if;
  update public.digital_pages set digital_page_order_id=v_order.id,status='PUBLISHED',published_at=coalesce(published_at,now()),version=version+1,updated_by=p_actor_user_id,updated_at=now() where id=v_page.id;
  update public.digital_page_orders set fulfillment_status='PUBLISHED',updated_at=now() where id=v_order.id;
  insert into public.audit_logs(id,tenant_id,actor_user_id,action,entity_type,entity_id,new_values,result,created_at)
  values(gen_random_uuid()::text,'MNTY-PLATFORM',p_actor_user_id,'DIGITAL_PAGE_PUBLISHED','digital_page_order',v_order.id::text,jsonb_build_object('page_id',v_page.id,'page_type',v_page.page_type),'SUCCESS',now());
  return jsonb_build_object('page_id',v_page.id,'order_id',v_order.id,'status','PUBLISHED','replayed',false);
end;
$function$;

REVOKE ALL ON FUNCTION public.fulfill_digital_page_publish(uuid,uuid,uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.fulfill_digital_page_publish(uuid,uuid,uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.fulfill_digital_page_publish(uuid,uuid,uuid) TO authenticated;

-- review_mantigo_captain_application
CREATE OR REPLACE FUNCTION public.review_mantigo_captain_application(p_admin_user_id uuid, p_captain_id uuid, p_decision text, p_vehicle_category text DEFAULT NULL::text, p_vehicle_model text DEFAULT NULL::text, p_vehicle_plate text DEFAULT NULL::text, p_service_areas jsonb DEFAULT NULL::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_status text; v_verification text;
begin
  if p_admin_user_id is null or p_admin_user_id <> auth.uid() then raise exception 'USER_CONTEXT_MISMATCH'; end if;
  if not public.mnty_can_platform_admin() then raise exception 'PLATFORM_ADMIN_REQUIRED'; end if;
  if p_captain_id is null then raise exception 'CAPTAIN_REQUIRED'; end if;
  if upper(p_decision) not in ('APPROVE','REJECT','SUSPEND') then raise exception 'INVALID_REVIEW_DECISION'; end if;
  if p_service_areas is not null and jsonb_typeof(p_service_areas) <> 'array' then raise exception 'INVALID_SERVICE_AREAS'; end if;

  if upper(p_decision)='APPROVE' then
    v_status:='ACTIVE'; v_verification:='VERIFIED';
  elsif upper(p_decision)='SUSPEND' then
    v_status:='SUSPENDED'; v_verification:='VERIFIED';
  else
    v_status:='REJECTED'; v_verification:='REJECTED';
  end if;

  update public.mantigo_captain_profiles
     set status=v_status,
         verification_status=v_verification,
         availability_status='OFFLINE',
         vehicle_category=coalesce(nullif(trim(p_vehicle_category),''),vehicle_category),
         vehicle_model=coalesce(nullif(trim(p_vehicle_model),''),vehicle_model),
         vehicle_plate=coalesce(nullif(trim(p_vehicle_plate),''),vehicle_plate),
         service_areas=coalesce(p_service_areas,service_areas),
         updated_at=now()
   where captain_id=p_captain_id;

  if not found then raise exception 'CAPTAIN_PROFILE_NOT_FOUND'; end if;

  insert into public.audit_logs(id,tenant_id,actor_user_id,action,entity_type,entity_id,old_values,new_values,result)
  values(
    'AUD-MG-'||replace(gen_random_uuid()::text,'-',''),'MNTY-PLATFORM',p_admin_user_id,
    'MANTIGO_CAPTAIN_APPLICATION_REVIEWED','MANTIGO_CAPTAIN',p_captain_id::text,
    '{}'::jsonb,jsonb_build_object('decision',upper(p_decision),'status',v_status,'verification_status',v_verification),'SUCCESS'
  );

  return jsonb_build_object('captain_id',p_captain_id,'status',v_status,'verification_status',v_verification);
end
$function$;

REVOKE ALL ON FUNCTION public.review_mantigo_captain_application(uuid,uuid,text,text,text,text,jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.review_mantigo_captain_application(uuid,uuid,text,text,text,text,jsonb) FROM anon;
GRANT EXECUTE ON FUNCTION public.review_mantigo_captain_application(uuid,uuid,text,text,text,text,jsonb) TO authenticated;

-- set_mantigo_financial_config_backend
CREATE OR REPLACE FUNCTION public.set_mantigo_financial_config_backend(p_admin_user_id uuid, p_commission_rate numeric, p_currency text DEFAULT 'EGP'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if p_admin_user_id is null or p_admin_user_id<>auth.uid() then raise exception 'USER_CONTEXT_MISMATCH'; end if;
  if not public.mnty_can_platform_admin() then raise exception 'PLATFORM_ADMIN_REQUIRED'; end if;
  if p_commission_rate is null or p_commission_rate<0 or p_commission_rate>100 then raise exception 'INVALID_COMMISSION_RATE'; end if;
  insert into public.mantigo_financial_config(id,commission_rate,currency,updated_by,updated_at)
  values(true,p_commission_rate,upper(coalesce(nullif(trim(p_currency),''),'EGP')),p_admin_user_id,now())
  on conflict(id) do update set commission_rate=excluded.commission_rate,currency=excluded.currency,updated_by=excluded.updated_by,updated_at=now();
  insert into public.audit_logs(id,tenant_id,actor_user_id,action,entity_type,entity_id,old_values,new_values,result)
  values('AUD-MG-'||replace(gen_random_uuid()::text,'-',''),'MNTY-PLATFORM',p_admin_user_id,
    'MANTIGO_FINANCIAL_CONFIG_UPDATED','MANTIGO_FINANCIAL','GLOBAL','{}'::jsonb,
    jsonb_build_object('commission_rate',p_commission_rate,'currency',upper(coalesce(nullif(trim(p_currency),''),'EGP'))),'SUCCESS');
  return jsonb_build_object('commission_rate',p_commission_rate,'currency',upper(coalesce(nullif(trim(p_currency),''),'EGP')));
end
$function$;

REVOKE ALL ON FUNCTION public.set_mantigo_financial_config_backend(uuid,numeric,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.set_mantigo_financial_config_backend(uuid,numeric,text) FROM anon;
GRANT EXECUTE ON FUNCTION public.set_mantigo_financial_config_backend(uuid,numeric,text) TO authenticated;

-- Exact Production ACL read-back before proposal:
-- anon EXECUTE = false; authenticated EXECUTE = true; service_role EXECUTE = false.
-- The statements above preserve that contract and do not grant service_role.
-- Required tests: registered platform admin succeeds; non-root tenant admin fails;
-- anon cannot execute; service_role cannot execute; function definitions pin an empty search_path.