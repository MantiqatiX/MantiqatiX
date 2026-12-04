begin;
revoke execute on function private.mnty_notify_order_status() from public, anon, authenticated;
commit;