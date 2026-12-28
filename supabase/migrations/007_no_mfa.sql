-- admin sem verificação em duas etapas (decisão do dono do site)
create or replace function is_admin() returns boolean language sql stable security definer set search_path=public,pg_temp as $$
 select exists(select 1 from profiles where id=auth.uid() and role='admin' and not suspended) $$;
