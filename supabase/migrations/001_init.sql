create type order_status as enum ('awaiting_payment','under_review','approved','rejected');
create table profiles(id uuid primary key references auth.users on delete cascade,
 full_name text not null default '' check(length(full_name)<=120),
 role text not null default 'student' check(role in('student','admin')),
 suspended boolean not null default false, created_at timestamptz not null default now());
create table settings(id boolean primary key default true check(id),
 course_name text not null default 'DESIGN PRO', description text not null default '',
 price_cents int check(price_cents>0), pix_key text, recipient_name text, qr_path text, support text);
insert into settings default values;
create table modules(id uuid primary key default gen_random_uuid(), title text not null,
 position int not null default 0, published boolean not null default false);
create table lessons(id uuid primary key default gen_random_uuid(),
 module_id uuid not null references modules on delete cascade, title text not null,
 description text not null default '', video_path text,
 position int not null default 0, published boolean not null default false);
create table materials(id uuid primary key default gen_random_uuid(),
 lesson_id uuid not null references lessons on delete cascade, title text not null, path text not null);
create table orders(id uuid primary key default gen_random_uuid(),
 user_id uuid not null references profiles on delete restrict, amount_cents int not null,
 status order_status not null default 'awaiting_payment', created_at timestamptz not null default now(),
 reviewed_by uuid references profiles, reviewed_at timestamptz, note text);
create unique index one_open_order on orders(user_id) where status<>'rejected';
create table payment_proofs(order_id uuid primary key references orders on delete restrict,
 path text not null unique, uploaded_at timestamptz not null default now());
create table enrollments(user_id uuid primary key references profiles on delete restrict,
 order_id uuid not null unique references orders, active boolean not null default true,
 created_at timestamptz not null default now());
create table progress(user_id uuid references profiles on delete cascade,
 lesson_id uuid references lessons on delete cascade, completed_at timestamptz not null default now(),
 primary key(user_id,lesson_id));
create table audit_logs(id bigint generated always as identity primary key, actor uuid,
 action text not null, target text, details jsonb, at timestamptz not null default now());

-- admin só com MFA (aal2)
create function is_admin() returns boolean language sql stable security definer set search_path=public as $$
 select exists(select 1 from profiles where id=auth.uid() and role='admin' and not suspended)
 and coalesce(auth.jwt()->>'aal','')='aal2' $$;
create function has_access() returns boolean language sql stable security definer set search_path=public as $$
 select exists(select 1 from enrollments e join profiles p on p.id=e.user_id
 where e.user_id=auth.uid() and e.active and not p.suspended) $$;

create function new_user() returns trigger language plpgsql security definer set search_path=public as $$
begin insert into profiles(id,full_name) values(new.id,left(coalesce(new.raw_user_meta_data->>'full_name',''),120));
return new; end $$;
create trigger on_signup after insert on auth.users for each row execute function new_user();

create function create_order() returns uuid language plpgsql security definer set search_path=public as $$
declare v uuid; price int;
begin
 if not exists(select 1 from profiles where id=auth.uid() and not suspended) then raise exception 'forbidden'; end if;
 select price_cents into price from settings where pix_key<>'' and recipient_name<>'';
 if price is null then raise exception 'sales_not_configured'; end if;
 insert into orders(user_id,amount_cents) values(auth.uid(),price)
  on conflict (user_id) where status<>'rejected' do nothing;
 select id into v from orders where user_id=auth.uid() and status<>'rejected';
 return v;
end $$;

-- chamada apenas pelo servidor, depois de validar o arquivo
create function submit_proof(p_user uuid,p_order uuid,p_path text) returns void language plpgsql security definer set search_path=public as $$
begin
 update orders set status='under_review' where id=p_order and user_id=p_user and status='awaiting_payment';
 if not found then raise exception 'invalid_order'; end if;
 insert into payment_proofs(order_id,path) values(p_order,p_path);
 insert into audit_logs(actor,action,target) values(p_user,'proof_submitted',p_order::text);
end $$;

create function review_payment(p_order uuid,p_approve boolean,p_note text default null) returns void language plpgsql security definer set search_path=public as $$
declare o orders;
begin
 if not is_admin() then raise exception 'forbidden'; end if;
 if p_approve is null then raise exception 'invalid'; end if;
 select * into o from orders where id=p_order for update;
 if o.status is distinct from 'under_review' then raise exception 'not_reviewable'; end if;
 update orders set status=case when p_approve then 'approved'::order_status else 'rejected'::order_status end,
  reviewed_by=auth.uid(), reviewed_at=now(), note=left(p_note,500) where id=p_order;
 if p_approve then insert into enrollments(user_id,order_id) values(o.user_id,o.id); end if;
 insert into audit_logs(actor,action,target) values(auth.uid(),
  case when p_approve then 'payment_approved_enrolled' else 'payment_rejected' end,p_order::text);
end $$;

create function set_suspended(p_user uuid,p_value boolean) returns void language plpgsql security definer set search_path=public as $$
begin
 if not is_admin() or p_user=auth.uid() then raise exception 'forbidden'; end if;
 update profiles set suspended=p_value where id=p_user;
 if not found then raise exception 'not_found'; end if;
 insert into audit_logs(actor,action,target,details) values(auth.uid(),'suspension',p_user::text,jsonb_build_object('suspended',p_value));
end $$;

create function log_change() returns trigger language plpgsql security definer set search_path=public as $$
declare a jsonb; b jsonb;
begin
 if tg_op<>'INSERT' then a:=to_jsonb(old); end if;
 if tg_op<>'DELETE' then b:=to_jsonb(new); end if;
 insert into audit_logs(actor,action,target,details) values(auth.uid(),tg_table_name||':'||tg_op,
  coalesce(b,a)->>'id',jsonb_build_object('before',a,'after',b));
 return null;
end $$;
do $$ declare t text; begin foreach t in array array['settings','modules','lessons','materials'] loop
 execute format('create trigger audit after insert or update or delete on %I for each row execute function log_change()',t);
end loop; end $$;
create function block_change() returns trigger language plpgsql as $$ begin raise exception 'audit_is_append_only'; end $$;
create trigger immutable before update or delete or truncate on audit_logs for each statement execute function block_change();

do $$ declare t text; begin foreach t in array array['profiles','settings','modules','lessons','materials','orders','payment_proofs','enrollments','progress','audit_logs'] loop
 execute format('alter table %I enable row level security',t);
 execute format('revoke all on %I from anon, authenticated',t);
 execute format('grant select on %I to authenticated',t);
end loop; end $$;
grant update(full_name) on profiles to authenticated;
grant update on settings to authenticated;
grant insert,update,delete on modules,lessons,materials to authenticated;
grant insert,delete on progress to authenticated;

create policy p_read on profiles for select using(id=auth.uid() or is_admin());
create policy p_edit on profiles for update using(id=auth.uid()) with check(id=auth.uid());
create policy s_read on settings for select to authenticated using(true);
create policy s_edit on settings for update using(is_admin()) with check(is_admin());
create policy m_read on modules for select using(published and has_access());
create policy l_read on lessons for select using(published and has_access()
 and exists(select 1 from modules m where m.id=module_id));
create policy f_read on materials for select using(exists(select 1 from lessons l where l.id=lesson_id));
create policy m_admin on modules for all using(is_admin()) with check(is_admin());
create policy l_admin on lessons for all using(is_admin()) with check(is_admin());
create policy f_admin on materials for all using(is_admin()) with check(is_admin());
create policy o_read on orders for select using(user_id=auth.uid() or is_admin());
create policy pp_read on payment_proofs for select using(is_admin());
create policy e_read on enrollments for select using(user_id=auth.uid() or is_admin());
create policy pr_read on progress for select using(user_id=auth.uid() or is_admin());
create policy pr_add on progress for insert with check(user_id=auth.uid() and exists(select 1 from lessons l where l.id=lesson_id));
create policy pr_del on progress for delete using(user_id=auth.uid());
create policy a_read on audit_logs for select using(is_admin());

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function is_admin(),has_access(),create_order(),review_payment(uuid,boolean,text),set_suspended(uuid,boolean) to authenticated;
grant execute on function submit_proof(uuid,uuid,text) to service_role;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values
 ('proofs','proofs',false,4194304,array['image/jpeg','image/png','application/pdf']),
 ('content','content',false,null,null);
