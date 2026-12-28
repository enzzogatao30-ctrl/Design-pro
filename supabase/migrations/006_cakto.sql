do $$ begin if exists(select 1 from orders where status='under_review') then
 raise exception 'Há comprovantes em análise: aprove ou recuse antes de migrar'; end if; end $$;
alter table orders add gateway_ref text unique;
revoke execute on function review_payment(uuid,boolean,text,text) from authenticated;
revoke execute on function submit_proof(uuid,uuid,text,text) from service_role;
create or replace function create_order() returns uuid language plpgsql security definer set search_path=public,pg_temp as $$
declare v uuid; price int;
begin
 if not exists(select 1 from profiles where id=auth.uid() and not suspended) then raise exception 'forbidden'; end if;
 select price_cents into price from settings;
 if price is null then raise exception 'sales_not_configured'; end if;
 insert into orders(user_id,amount_cents) values(auth.uid(),price) on conflict (user_id) where status not in('rejected','cancelled') do nothing;
 select id into v from orders where user_id=auth.uid() and status not in('rejected','cancelled'); return v;
end $$;
create function confirm_payment(p_order uuid,p_ref text,p_cents int) returns text language plpgsql security definer set search_path=public,pg_temp as $$
declare o orders;
begin
 if exists(select 1 from orders where gateway_ref=p_ref) then return 'repeated'; end if;
 select * into o from orders where id=p_order for update;
 if not found then return 'unmatched'; end if;
 if p_cents is null or p_cents<o.amount_cents then return 'wrong_amount'; end if;
 if exists(select 1 from orders where user_id=o.user_id and status='approved') then return 'paid_twice'; end if;
 update orders set status='cancelled' where user_id=o.user_id and id<>o.id and status='awaiting_payment';
 update orders set status='approved', gateway_ref=p_ref where id=o.id;
 insert into enrollments(user_id,order_id) values(o.user_id,o.id) on conflict(user_id) do update set active=true, order_id=excluded.order_id;
 return 'approved';
end $$;
create function revoke_payment(p_ref text) returns text language plpgsql security definer set search_path=public,pg_temp as $$
declare v uuid;
begin
 update orders set status='cancelled' where gateway_ref=p_ref and status='approved' returning id into v;
 if v is null then return 'nothing_to_revoke'; end if;
 update enrollments set active=false where order_id=v; return 'revoked';
end $$;
revoke execute on function confirm_payment(uuid,text,int),revoke_payment(text) from public,anon,authenticated;
grant execute on function confirm_payment(uuid,text,int),revoke_payment(text) to service_role;
