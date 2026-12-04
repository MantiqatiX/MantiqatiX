-- Review-only proposal. Apply together with FINANCIAL_RPC_AUTHENTICATED_EXECUTION.sql.
-- The legacy post_financial_journal(jsonb,jsonb) RPC remains postgres-only.
BEGIN;
CREATE OR REPLACE FUNCTION public.post_financial_journal_backend(p_user_id uuid,p_entry jsonb,p_lines jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE
 v_id varchar := NULLIF(p_entry->>'id','');
 v_tenant varchar := NULLIF(p_entry->>'tenant_id','');
 v_total_debit numeric := COALESCE((p_entry->>'total_debit')::numeric,0);
 v_total_credit numeric := COALESCE((p_entry->>'total_credit')::numeric,0);
 v_entry_date date := COALESCE(NULLIF(p_entry->>'entry_date','')::date,CURRENT_DATE);
 v_entry_number varchar;
 v_reference_type varchar := NULLIF(p_entry->>'reference_type','');
 v_reference_id varchar := NULLIF(p_entry->>'reference_id','');
 v_description text := COALESCE(p_entry->>'description','');
 v_business_id uuid := NULLIF(p_entry->>'business_id','')::uuid;
 v_branch_id varchar := NULLIF(p_entry->>'branch_id','');
 v_organization_id varchar := NULLIF(p_entry->>'organization_id','');
 v_business_organization varchar;
 v_branch_business uuid;
 v_branch_organization varchar;
 v_line jsonb;
 v_line_ordinality bigint;
 v_line_number integer;
 v_line_count integer := 0;
 v_line_debit numeric := 0;
 v_line_credit numeric := 0;
 v_account varchar;
 v_seen_line_numbers integer[] := ARRAY[]::integer[];
 v_existing public.journal_entries%ROWTYPE;
 v_existing_line_count integer := 0;
 v_matching_line_count integer := 0;
 v_existing_ledger_count integer := 0;
 v_matching_ledger_count integer := 0;
 v_posted_count integer := 0;
BEGIN
 IF p_user_id IS NULL OR p_user_id IS DISTINCT FROM auth.uid()
    OR (auth.jwt()->>'is_anonymous') IS DISTINCT FROM 'false' THEN
   RAISE EXCEPTION 'USER_CONTEXT_MISMATCH';
 END IF;
 IF v_id IS NULL THEN RAISE EXCEPTION 'JOURNAL_ID_REQUIRED'; END IF;
 IF v_tenant IS NULL OR v_tenant='' THEN RAISE EXCEPTION 'TENANT_REQUIRED'; END IF;
 IF v_total_debit<=0 OR v_total_debit<>v_total_credit THEN RAISE EXCEPTION 'UNBALANCED_JOURNAL'; END IF;
 IF pg_catalog.jsonb_typeof(p_lines) IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'JOURNAL_LINES_REQUIRED'; END IF;
 IF pg_catalog.jsonb_array_length(p_lines)=0 THEN RAISE EXCEPTION 'JOURNAL_LINES_REQUIRED'; END IF;
 IF pg_catalog.jsonb_array_length(p_lines)>500 THEN RAISE EXCEPTION 'TOO_MANY_JOURNAL_LINES'; END IF;
 v_entry_number := COALESCE(NULLIF(p_entry->>'entry_number',''),v_id);

 -- Resolve and verify branch -> business -> organization within the same tenant.
 IF v_branch_id IS NOT NULL THEN
   SELECT b.business_id,b.organization_id INTO v_branch_business,v_branch_organization
   FROM public.branches b WHERE b.id=v_branch_id AND b.tenant_id=v_tenant;
   IF NOT FOUND THEN RAISE EXCEPTION 'BRANCH_NOT_IN_TENANT'; END IF;
   IF v_business_id IS NOT NULL AND v_business_id IS DISTINCT FROM v_branch_business THEN
     RAISE EXCEPTION 'BRANCH_BUSINESS_MISMATCH';
   END IF;
   v_business_id := v_branch_business;
   IF v_organization_id IS NOT NULL AND v_branch_organization IS NOT NULL
      AND v_organization_id IS DISTINCT FROM v_branch_organization THEN
     RAISE EXCEPTION 'BRANCH_ORGANIZATION_MISMATCH';
   END IF;
   IF v_organization_id IS NULL THEN v_organization_id := v_branch_organization; END IF;
 END IF;

 IF v_business_id IS NOT NULL THEN
   SELECT b.organization_id INTO v_business_organization
   FROM public.businesses b WHERE b.id=v_business_id AND b.tenant_id=v_tenant;
   IF NOT FOUND THEN RAISE EXCEPTION 'BUSINESS_NOT_IN_TENANT'; END IF;
   IF v_organization_id IS NOT NULL AND v_business_organization IS DISTINCT FROM v_organization_id THEN
     RAISE EXCEPTION 'BUSINESS_ORGANIZATION_MISMATCH';
   END IF;
   IF v_organization_id IS NULL THEN v_organization_id := v_business_organization; END IF;
 END IF;

 IF v_organization_id IS NOT NULL AND NOT EXISTS (
   SELECT 1 FROM public.organizations o WHERE o.id=v_organization_id AND o.tenant_id=v_tenant
 ) THEN
   RAISE EXCEPTION 'ORGANIZATION_NOT_IN_TENANT';
 END IF;

 -- Tenant-level finance members may post across the tenant; scoped memberships
 -- must match the resolved business and branch.
 IF NOT EXISTS (
   SELECT 1 FROM public.user_memberships um
   WHERE um.user_id=p_user_id
     AND um.tenant_id::text=v_tenant
     AND um.status='ACTIVE'
     AND pg_catalog.upper(um.role)=ANY(ARRAY[
       'OWNER','BUSINESS_OWNER','ADMIN','SUPER_ADMIN','ACCOUNTANT','FINANCE','FINANCE_MANAGER'
     ]::text[])
     AND (um.organization_id IS NULL OR um.organization_id=v_organization_id)
     AND (um.business_id IS NULL OR um.business_id=v_business_id)
     AND (um.branch_id IS NULL OR (v_branch_id IS NOT NULL AND um.branch_id=v_branch_id))
 ) THEN
   RAISE EXCEPTION 'FINANCIAL_MEMBERSHIP_REQUIRED';
 END IF;

 -- Validate each line, account tenant, totals, and unique positive line numbers.
 FOR v_line,v_line_ordinality IN
   SELECT x.value,x.ordinality
   FROM pg_catalog.jsonb_array_elements(p_lines) WITH ORDINALITY AS x(value,ordinality)
   ORDER BY x.ordinality
 LOOP
   v_account := NULLIF(v_line->>'account_id','');
   IF v_account IS NULL THEN RAISE EXCEPTION 'ACCOUNT_REQUIRED'; END IF;
   v_line_number := COALESCE(NULLIF(v_line->>'line_number','')::integer,v_line_ordinality::integer);
   IF v_line_number<=0 THEN RAISE EXCEPTION 'INVALID_LINE_NUMBER'; END IF;
   IF v_line_number=ANY(v_seen_line_numbers) THEN RAISE EXCEPTION 'DUPLICATE_LINE_NUMBER'; END IF;
   v_seen_line_numbers := pg_catalog.array_append(v_seen_line_numbers,v_line_number);
   IF COALESCE((v_line->>'debit')::numeric,0)<0 OR COALESCE((v_line->>'credit')::numeric,0)<0 THEN
     RAISE EXCEPTION 'NEGATIVE_LINE_AMOUNT';
   END IF;
   IF COALESCE((v_line->>'debit')::numeric,0)>0 AND COALESCE((v_line->>'credit')::numeric,0)>0 THEN
     RAISE EXCEPTION 'LINE_CANNOT_HAVE_BOTH_DEBIT_AND_CREDIT';
   END IF;
   IF COALESCE((v_line->>'debit')::numeric,0)=0 AND COALESCE((v_line->>'credit')::numeric,0)=0 THEN
     RAISE EXCEPTION 'EMPTY_JOURNAL_LINE';
   END IF;
   IF NOT EXISTS (
     SELECT 1 FROM public.chart_of_accounts c
     WHERE c.id=v_account AND c.tenant_id=v_tenant AND c.is_active=true
   ) THEN RAISE EXCEPTION 'ACCOUNT_NOT_ACTIVE_FOR_TENANT'; END IF;
   v_line_debit := v_line_debit+COALESCE((v_line->>'debit')::numeric,0);
   v_line_credit := v_line_credit+COALESCE((v_line->>'credit')::numeric,0);
   v_line_count := v_line_count+1;
 END LOOP;

 IF v_line_count=0 OR v_line_debit<=0 OR v_line_debit<>v_total_debit
    OR v_line_credit<>v_total_credit OR v_line_debit<>v_line_credit THEN
   RAISE EXCEPTION 'JOURNAL_LINE_TOTAL_MISMATCH';
 END IF;

 -- Serialize same-id requests. Retries must match the original entry and lines exactly.
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_id,0));
 SELECT je.* INTO v_existing FROM public.journal_entries je WHERE je.id=v_id FOR UPDATE;
 IF FOUND THEN
   IF v_existing.tenant_id IS DISTINCT FROM v_tenant
      OR v_existing.created_by IS DISTINCT FROM p_user_id
      OR v_existing.organization_id IS DISTINCT FROM v_organization_id
      OR v_existing.business_id IS DISTINCT FROM v_business_id
      OR v_existing.branch_id IS DISTINCT FROM v_branch_id
      OR v_existing.entry_number IS DISTINCT FROM v_entry_number
      OR v_existing.reference_type IS DISTINCT FROM v_reference_type
      OR v_existing.reference_id IS DISTINCT FROM v_reference_id
      OR v_existing.description IS DISTINCT FROM v_description
      OR v_existing.status IS DISTINCT FROM 'POSTED'
      OR v_existing.total_debit IS DISTINCT FROM v_total_debit
      OR v_existing.total_credit IS DISTINCT FROM v_total_credit
      OR v_existing.entry_date IS DISTINCT FROM v_entry_date THEN
     RAISE EXCEPTION 'JOURNAL_IDEMPOTENCY_CONFLICT';
   END IF;
   SELECT pg_catalog.count(*) INTO v_existing_line_count
   FROM public.journal_entry_lines jel WHERE jel.journal_entry_id=v_id;
   SELECT pg_catalog.count(*) INTO v_matching_line_count
   FROM pg_catalog.jsonb_array_elements(p_lines) WITH ORDINALITY AS x(value,ordinality)
   JOIN public.journal_entry_lines jel
     ON jel.journal_entry_id=v_id
    AND jel.line_number=COALESCE(NULLIF(x.value->>'line_number','')::integer,x.ordinality::integer)
    AND jel.account_id=x.value->>'account_id'
    AND jel.debit=COALESCE((x.value->>'debit')::numeric,0)
    AND jel.credit=COALESCE((x.value->>'credit')::numeric,0)
    AND COALESCE(jel.description,'')=COALESCE(x.value->>'description','');
   SELECT pg_catalog.count(*) INTO v_existing_ledger_count
   FROM public.general_ledger gl WHERE gl.journal_entry_id=v_id;
   SELECT pg_catalog.count(*) INTO v_matching_ledger_count
   FROM public.journal_entry_lines jel
   JOIN public.general_ledger gl
     ON gl.journal_entry_id=jel.journal_entry_id
    AND gl.journal_line_id=jel.id
    AND gl.account_id=jel.account_id
    AND gl.debit=jel.debit
    AND gl.credit=jel.credit
   WHERE jel.journal_entry_id=v_id;
   IF v_existing_line_count<>v_line_count OR v_matching_line_count<>v_line_count
      OR v_existing_ledger_count<>v_line_count OR v_matching_ledger_count<>v_line_count THEN
     RAISE EXCEPTION 'JOURNAL_IDEMPOTENCY_CONFLICT';
   END IF;
   RETURN pg_catalog.jsonb_build_object('id',v_id,'status','POSTED','line_count',v_line_count,'idempotent',true);
 END IF;

 INSERT INTO public.journal_entries(
   id,tenant_id,organization_id,business_id,branch_id,entry_number,reference_type,reference_id,
   description,status,total_debit,total_credit,entry_date,posted_at,created_by
 )
 VALUES(
   v_id,v_tenant,v_organization_id,v_business_id,v_branch_id,v_entry_number,v_reference_type,v_reference_id,
   v_description,'DRAFT',v_total_debit,v_total_credit,v_entry_date,NULL,p_user_id
 );

 FOR v_line,v_line_ordinality IN
   SELECT x.value,x.ordinality
   FROM pg_catalog.jsonb_array_elements(p_lines) WITH ORDINALITY AS x(value,ordinality)
   ORDER BY x.ordinality
 LOOP
   v_line_number := COALESCE(NULLIF(v_line->>'line_number','')::integer,v_line_ordinality::integer);
   INSERT INTO public.journal_entry_lines(id,journal_entry_id,account_id,line_number,debit,credit,description)
   VALUES(
     pg_catalog.gen_random_uuid()::text,v_id,v_line->>'account_id',v_line_number,
     COALESCE((v_line->>'debit')::numeric,0),COALESCE((v_line->>'credit')::numeric,0),v_line->>'description'
   );
 END LOOP;

 -- The live BEFORE trigger validates POSTED entries against their lines; the AFTER
 -- trigger writes general_ledger. Insert DRAFT, insert lines, then transition once.
 UPDATE public.journal_entries
 SET status='POSTED'
 WHERE id=v_id AND tenant_id=v_tenant AND created_by=p_user_id AND status='DRAFT';
 GET DIAGNOSTICS v_posted_count = ROW_COUNT;
 IF v_posted_count<>1 THEN RAISE EXCEPTION 'JOURNAL_POST_STATE_TRANSITION_FAILED'; END IF;

 SELECT pg_catalog.count(*) INTO v_existing_ledger_count
 FROM public.general_ledger gl WHERE gl.journal_entry_id=v_id;
 SELECT pg_catalog.count(*) INTO v_matching_ledger_count
 FROM public.journal_entry_lines jel
 JOIN public.general_ledger gl
   ON gl.journal_entry_id=jel.journal_entry_id
  AND gl.journal_line_id=jel.id
  AND gl.account_id=jel.account_id
  AND gl.debit=jel.debit
  AND gl.credit=jel.credit
 WHERE jel.journal_entry_id=v_id;
 IF v_existing_ledger_count<>v_line_count OR v_matching_ledger_count<>v_line_count THEN
   RAISE EXCEPTION 'GENERAL_LEDGER_POST_FAILED';
 END IF;

 RETURN pg_catalog.jsonb_build_object('id',v_id,'status','POSTED','line_count',v_line_count,'idempotent',false);
END;
$function$;
COMMIT;
