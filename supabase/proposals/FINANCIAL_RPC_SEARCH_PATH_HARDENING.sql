-- REVIEW PROPOSAL ONLY — NOT A SUPABASE MIGRATION.
-- Generated from read-only Production definitions on 2026-12-04.
-- No live database change was made while preparing this proposal.
-- This change only pins SECURITY DEFINER search_path; it does not alter logic,
-- signatures, ownership, or existing grants.

-- Live signature: assert_financial_membership(character varying)
-- Live owner: postgres; live ACL: {postgres=X/postgres}
CREATE OR REPLACE FUNCTION public.assert_financial_membership(p_tenant_id character varying)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v_role varchar;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'UNAUTHENTICATED'; END IF;
  SELECT role INTO v_role FROM public.user_memberships
  WHERE user_id = auth.uid() AND tenant_id = p_tenant_id AND status = 'ACTIVE'
  ORDER BY created_at ASC LIMIT 1;
  IF v_role IS NULL THEN RAISE EXCEPTION 'TENANT_ACCESS_DENIED'; END IF;
  IF upper(v_role) NOT IN ('ADMIN','SUPER_ADMIN','OWNER','BUSINESS_OWNER','ACCOUNTANT','FINANCE_MANAGER','FINANCE') THEN RAISE EXCEPTION 'FINANCE_ROLE_REQUIRED'; END IF;
END; $function$;


-- Live signature: preview_commission_backend(character varying,uuid,character varying,numeric)
-- Live owner: postgres; live ACL: {postgres=X/postgres,authenticated=X/postgres}
CREATE OR REPLACE FUNCTION public.preview_commission_backend(p_tenant_id character varying, p_business_id uuid, p_module_id character varying, p_gross_amount numeric)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare r public.commission_rules%rowtype; v_commission numeric; v_net numeric;
begin
 perform public.assert_financial_membership(p_tenant_id);
 if p_gross_amount is null or p_gross_amount<0 then raise exception 'INVALID_GROSS_AMOUNT'; end if;
 select * into r from public.commission_rules
 where tenant_id=p_tenant_id and active=true
 and (business_id=p_business_id or business_id is null)
 and (module_id=p_module_id or module_id is null)
 order by case when business_id=p_business_id then 0 else 1 end,
          case when module_id=p_module_id then 0 else 1 end,
          updated_at desc limit 1;
 if not found then raise exception 'COMMISSION_RULE_NOT_CONFIGURED'; end if;
 if upper(coalesce(r.rule_type,'PERCENTAGE'))<>'PERCENTAGE' then raise exception 'COMMISSION_RULE_TYPE_UNSUPPORTED_FOR_ORDER_FLOW'; end if;
 if coalesce(r.percentage,0)<0 or coalesce(r.percentage,0)>100 then raise exception 'COMMISSION_RULE_INVALID'; end if;
 v_commission=round(p_gross_amount*coalesce(r.percentage,0)/100,2); v_net=round(p_gross_amount-v_commission,2);
 return jsonb_build_object('rule_id',r.id,'module_id',r.module_id,'rate_percent',r.percentage,'gross_amount',p_gross_amount,'commission_amount',v_commission,'provider_net_amount',v_net);
end $function$;

