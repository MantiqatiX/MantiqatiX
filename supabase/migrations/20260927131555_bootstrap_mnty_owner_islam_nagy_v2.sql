do $$
declare
  v_user uuid;
begin
  select id into v_user
  from auth.users
  where lower(email)=lower('islam.nagy2022@gmail.com')
  limit 1;

  if v_user is null then
    raise exception 'Owner account islam.nagy2022@gmail.com does not exist';
  end if;

  insert into public.tenants (id,name,code,status,settings)
  values ('MNTY-PLATFORM','MNTY Platform','MNTY','ACTIVE','{"bootstrap":"2026-09-27","owner_email":"islam.nagy2022@gmail.com"}'::jsonb)
  on conflict (id) do nothing;

  insert into public.organizations (id,tenant_id,name,code,status,settings)
  values ('MNTY-MAIN','MNTY-PLATFORM','MNTY Main Organization','MNTY-ORG','ACTIVE','{"bootstrap":"2026-09-27"}'::jsonb)
  on conflict (id) do nothing;

  insert into public.user_memberships
    (id,user_id,tenant_id,organization_id,business_id,branch_id,role,permissions,status)
  values
    ('MNTY-OWNER-'||replace(v_user::text,'-',''),v_user,'MNTY-PLATFORM','MNTY-MAIN',null,null,'OWNER',
     '{"platform":true,"admin":true,"owner":true,"all_modules":true}'::jsonb,'ACTIVE')
  on conflict (id) do update
    set user_id=excluded.user_id,
        tenant_id=excluded.tenant_id,
        organization_id=excluded.organization_id,
        role='OWNER',
        permissions=excluded.permissions,
        status='ACTIVE';
end $$;