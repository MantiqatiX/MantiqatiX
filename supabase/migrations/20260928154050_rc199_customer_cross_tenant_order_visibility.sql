create policy orders_customer_select_own
on public.orders
for select
to authenticated
using (
  coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
  and customer_id = auth.uid()
);