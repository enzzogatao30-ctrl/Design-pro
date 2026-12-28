update settings set price_cents=2500;
create table challenges(id uuid primary key default gen_random_uuid(),
 title text not null check(length(title) between 3 and 100), brief text not null check(length(brief)<=2000), objective text not null check(length(objective)<=500),
 category text not null check(category in('thumbnails','logotipos','identidade','banners','posts','cartazes')),
 level text not null check(level in('iniciante','intermediario','avancado')),
 cover_path text, closed boolean not null default false, created_at timestamptz not null default now());
create table submissions(id uuid primary key default gen_random_uuid(), challenge_id uuid not null references challenges,
 user_id uuid not null references profiles on delete cascade, title text not null check(length(title) between 1 and 100),
 path text not null unique, public boolean not null default false,
 status text not null default 'sent' check(status in('sent','approved','redo')),
 feedback text check(length(feedback)<=2000), created_at timestamptz not null default now());
create table likes(submission_id uuid references submissions on delete cascade, user_id uuid default auth.uid() references profiles on delete cascade, primary key(submission_id,user_id));
alter table challenges enable row level security; alter table submissions enable row level security; alter table likes enable row level security;
revoke all on challenges,submissions,likes from anon,authenticated;
grant select,insert,update on challenges to authenticated;
grant select, update(status,feedback) on submissions to authenticated;
grant select,insert,delete on likes to authenticated;
create policy c_read on challenges for select using(has_access() or is_admin());
create policy c_add on challenges for insert with check(is_admin());
create policy c_edit on challenges for update using(is_admin()) with check(is_admin());
create policy s_read on submissions for select using(is_admin() or (has_access() and (user_id=auth.uid() or (public and status='approved'))));
create policy s_eval on submissions for update using(is_admin()) with check(is_admin());
create policy k_read on likes for select using(user_id=auth.uid());
create policy k_add on likes for insert with check(user_id=auth.uid() and has_access() and exists(select 1 from submissions s where s.id=submission_id and s.public and s.status='approved'));
create policy k_del on likes for delete using(user_id=auth.uid());
create function submit_project(p_user uuid,p_challenge uuid,p_path text,p_title text,p_public boolean) returns void language plpgsql security definer set search_path=public as $$
begin
 perform 1 from enrollments e join profiles p on p.id=e.user_id where e.user_id=p_user and e.active and not p.suspended for update of e;
 if not found then raise exception 'forbidden'; end if;
 if not exists(select 1 from challenges where id=p_challenge and not closed) then raise exception 'closed'; end if;
 if (select count(*) from submissions where user_id=p_user and challenge_id=p_challenge)>=5 then raise exception 'limit'; end if;
 insert into submissions(challenge_id,user_id,path,title,public) values(p_challenge,p_user,p_path,p_title,p_public);
end $$;
create function gallery() returns table(id uuid,title text,path text,author text,likes bigint,liked boolean) language sql stable security definer set search_path=public as $$
 select s.id,s.title,s.path,split_part(p.full_name,' ',1),count(k.user_id),coalesce(bool_or(k.user_id=auth.uid()),false)
 from submissions s join profiles p on p.id=s.user_id left join likes k on k.submission_id=s.id
 where s.public and s.status='approved' and not p.suspended and (has_access() or is_admin())
 group by s.id,p.full_name order by s.created_at desc limit 24 $$;
revoke execute on function submit_project(uuid,uuid,text,text,boolean),gallery() from public,anon,authenticated;
grant execute on function gallery() to authenticated;
grant execute on function submit_project(uuid,uuid,text,text,boolean) to service_role;
create trigger audit after insert or update on challenges for each row execute function log_change();
create trigger audit after update on submissions for each row execute function log_change();
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('lab','lab',false,4194304,array['image/jpeg','image/png']);
