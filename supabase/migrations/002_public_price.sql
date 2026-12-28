create function public_price() returns int language sql stable security definer set search_path=public as $$ select price_cents from settings $$;
revoke execute on function public_price() from public;
grant execute on function public_price() to anon, authenticated;
