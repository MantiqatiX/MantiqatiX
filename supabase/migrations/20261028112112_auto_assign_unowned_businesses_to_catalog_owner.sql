
create or replace function public.assign_default_owner_to_unowned_business()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_owner_id uuid;
begin
  -- If the creation flow already linked an owner in this transaction, leave it unchanged.
  if exists (
    select 1
    from public.user_memberships um
    where um.business_id = new.id
      and um.role in ('BUSINESS_OWNER', 'OWNER')
      and um.status = 'ACTIVE'
  ) then
    return new;
  end if;

  -- The requested address was supplied as .vom; the existing confirmed account is .com.
  select u.id
    into v_owner_id
  from auth.users u
  where lower(trim(u.email)) = 'islam.nagy3033@gmail.com'
    and u.email_confirmed_at is not null
  order by u.created_at
  limit 1;

  if v_owner_id is null then
    raise exception 'Default catalog owner account islam.nagy3033@gmail.com was not found or is not confirmed; business creation cancelled to avoid an unowned activity.';
  end if;

  insert into public.user_memberships
    (id, user_id, tenant_id, organization_id, business_id, role, permissions, status)
  values
    (
      'AUTO-BIZ-OWNER-' || replace(gen_random_uuid()::text, '-', ''),
      v_owner_id,
      coalesce(new.tenant_id, 'MNTY-PLATFORM'),
      new.organization_id,
      new.id,
      'BUSINESS_OWNER',
      jsonb_build_object(
        'owner', true,
        'catalog', true,
        'catalog_write', true,
        'content_manage', true,
        'profile_manage', true,
        'catalog_read_only', false,
        'owner_linked_by_admin', true,
        'auto_assigned_default_owner', true
      ),
      'ACTIVE'
    );

  return new;
end;
$$;

drop trigger if exists trg_assign_default_owner_to_unowned_business on public.businesses;

create constraint trigger trg_assign_default_owner_to_unowned_business
after insert on public.businesses
deferrable initially deferred
for each row
execute function public.assign_default_owner_to_unowned_business();
