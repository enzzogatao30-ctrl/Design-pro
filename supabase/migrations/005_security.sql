drop index one_open_order;
create unique index one_open_order on orders(user_id) where status not in('rejected','cancelled');
alter table orders add bank_ref text unique;
alter table payment_proofs add sha256 text unique;
alter table audit_logs add ip text;
create table order_history(id bigint generated always as identity primary key, order_id uuid not null references orders, status order_status not null, actor uuid, at timestamptz not null default now());
create table rate_limits(key text, slot timestamptz, n int not null default 1, primary key(key,slot));
alter table order_history enable row level security; alter table rate_limits enable row level security;
revoke all on order_history,rate_limits from anon,authenticated; grant select on order_history to authenticated;
create policy h_read on order_history for select using(is_admin() or exists(select 1 from orders o where o.id=order_id and o.user_id=auth.uid()));
create function track_status() returns trigger language plpgsql security definer as $$ begin
 if tg_op='INSERT' or new.status is distinct from old.status then insert into order_history(order_id,status,actor) values(new.id,new.status,coalesce(auth.uid(),new.user_id)); end if; return null; end $$;
create trigger history after insert or update on orders for each row execute function track_status();
create trigger immutable before update or delete or truncate on order_history for each statement execute function block_change();
-- admin: MFA feito há no máximo 8 horas
create or replace function is_admin() returns boolean language sql stable security definer as $$
 select exists(select 1 from profiles where id=auth.uid() and role='admin' and not suspended) and coalesce(auth.jwt()->>'aal','')='aal2'
 and exists(select 1 from jsonb_array_elements(coalesce(auth.jwt()->'amr','[]')) a where a->>'method'='totp' and (a->>'timestamp')::bigint > extract(epoch from now())-28800) $$;
create or replace function create_order() returns uuid language plpgsql security definer as $$
declare v uuid; price int;
begin
 if not exists(select 1 from profiles where id=auth.uid() and not suspended) then raise exception 'forbidden'; end if;
 select price_cents into price from settings where pix_key<>'' and recipient_name<>'';
 if price is null then raise exception 'sales_not_configured'; end if;
 insert into orders(user_id,amount_cents) values(auth.uid(),price) on conflict (user_id) where status not in('rejected','cancelled') do nothing;
 select id into v from orders where user_id=auth.uid() and status not in('rejected','cancelled'); return v;
end $$;
create function cancel_order(p_order uuid) returns void language plpgsql security definer as $$ begin
 update orders set status='cancelled' where id=p_order and user_id=auth.uid() and status='awaiting_payment';
 if not found then raise exception 'not_cancellable'; end if; end $$;
drop function submit_proof(uuid,uuid,text);
create function submit_proof(p_user uuid,p_order uuid,p_path text,p_hash text) returns void language plpgsql security definer as $$ begin
 update orders set status='under_review' where id=p_order and user_id=p_user and status='awaiting_payment';
 if not found then raise exception 'invalid_order'; end if;
 insert into payment_proofs(order_id,path,sha256) values(p_order,p_path,p_hash);
 insert into audit_logs(actor,action,target) values(p_user,'proof_submitted',p_order::text); end $$;
drop function review_payment(uuid,boolean,text);
create function review_payment(p_order uuid,p_approve boolean,p_note text,p_ref text) returns void language plpgsql security definer as $$
declare o orders; ref text := upper(regexp_replace(coalesce(p_ref,''),'\s','','g'));
begin
 if not is_admin() then raise exception 'forbidden'; end if;
 select * into o from orders where id=p_order for update;
 if p_approve is null or o.status is distinct from 'under_review' or o.user_id=auth.uid() then raise exception 'not_reviewable'; end if;
 if p_approve and length(ref)<10 then raise exception 'bank_ref_required'; end if;
 update orders set status=case when p_approve then 'approved'::order_status else 'rejected'::order_status end,
  bank_ref=case when p_approve then ref end, reviewed_by=auth.uid(), reviewed_at=now(), note=left(p_note,500) where id=p_order;
 if p_approve then insert into enrollments(user_id,order_id) values(o.user_id,o.id) on conflict(user_id) do update set active=true, order_id=excluded.order_id; end if;
 insert into audit_logs(actor,action,target) values(auth.uid(),case when p_approve then 'payment_approved' else 'payment_rejected' end,p_order::text);
end $$;
create function rate_ok(p_key text,p_max int,p_secs int) returns boolean language sql security definer as $$
 insert into rate_limits(key,slot) values(p_key,to_timestamp(floor(extract(epoch from now())/p_secs)*p_secs))
 on conflict(key,slot) do update set n=rate_limits.n+1 returning n<=p_max $$;
create function log_event(p_actor uuid,p_action text,p_target text,p_ip text) returns void language sql security definer as $$
 insert into audit_logs(actor,action,target,ip) values(p_actor,p_action,p_target,p_ip) $$;
revoke execute on function track_status(),cancel_order(uuid),submit_proof(uuid,uuid,text,text),review_payment(uuid,boolean,text,text),rate_ok(text,int,int),log_event(uuid,text,text,text) from public,anon,authenticated;
grant execute on function cancel_order(uuid),review_payment(uuid,boolean,text,text) to authenticated;
grant execute on function submit_proof(uuid,uuid,text,text),rate_ok(text,int,int),log_event(uuid,text,text,text) to service_role;
-- evita sequestro de SECURITY DEFINER por tabelas temporárias
do $$ declare f regprocedure; begin for f in select oid::regprocedure from pg_proc where pronamespace='public'::regnamespace and prosecdef loop
 execute format('alter function %s set search_path=public,pg_temp',f); end loop; end $$;
