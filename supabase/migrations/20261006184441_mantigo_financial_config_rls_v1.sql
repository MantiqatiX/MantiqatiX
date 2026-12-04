
alter table public.mantigo_financial_config enable row level security;

revoke all on table public.mantigo_financial_config from anon, authenticated;

drop policy if exists mantigo_financial_config_admin_select on public.mantigo_financial_config;
create policy mantigo_financial_config_admin_select
on public.mantigo_financial_config
for select
to authenticated
using ((select public.mnty_can_platform_admin()));

drop policy if exists mantigo_financial_config_admin_update on public.mantigo_financial_config;
create policy mantigo_financial_config_admin_update
on public.mantigo_financial_config
for update
to authenticated
using ((select public.mnty_can_platform_admin()))
with check ((select public.mnty_can_platform_admin()));
