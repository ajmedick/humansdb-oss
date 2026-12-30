create table public.cv_headers (
 handle text primary key references public.cv_handles(handle) on update cascade on delete cascade,
 person text not null check(length(trim(person)) between 1 and 80),
 role text, location text, country text, time_zone text,
 photo text check(photo is null or photo='' or photo ~ '^data:image/jpeg;base64,[a-zA-Z0-9+/=]+$'),
 updated_at timestamptz not null default now()
);
alter table public.cv_headers enable row level security;
revoke all on public.cv_headers from public,anon,authenticated;
grant select on public.cv_headers to anon,authenticated;
grant insert,update,delete on public.cv_headers to authenticated;
create policy visible_header on public.cv_headers for select to anon,authenticated using(true);
create policy manage_header on public.cv_headers for all to authenticated
 using(handle in (select h.handle from public.cv_handles h where h.owner_id=(select auth.uid())))
 with check(handle in (select h.handle from public.cv_handles h where h.owner_id=(select auth.uid())));

-- Keep the last complete snapshot accessible to its owner alone while a header exists.
alter policy published_read on public.cv_profiles using
 (not exists(select 1 from public.cv_headers h where h.handle=cv_profiles.handle));
create policy owner_snapshot on public.cv_profiles for select to authenticated
 using(handle in (select h.handle from public.cv_handles h where h.owner_id=(select auth.uid())));

create or replace function public.cv_change(previous_handle text, desired_handle text, operation text, snapshot jsonb default null)
returns text language plpgsql security invoker set search_path='' as $$
declare
 slug text := lower(trim(desired_handle));
begin
 if auth.uid() is null or operation is null or operation not in ('claim','publish','unpublish','private') then
  raise exception 'Invalid request';
 end if;
 if previous_handle is null then
  if operation='unpublish' then raise exception 'No handle'; end if;
  insert into public.cv_handles(handle) values (slug);
 else
  update public.cv_handles set handle=slug where owner_id=auth.uid() and handle=previous_handle;
  if not found then raise exception 'Profile changed. Reopen settings.'; end if;
 end if;
 if operation='private' then
  insert into public.cv_headers(handle,person,role,location,country,time_zone,photo)
  values(slug,snapshot->>'person',snapshot->>'role',snapshot->>'location',snapshot->>'country',snapshot->>'time_zone',snapshot->>'photo')
  on conflict(handle) do update set person=excluded.person,role=excluded.role,location=excluded.location,
    country=excluded.country,time_zone=excluded.time_zone,photo=excluded.photo,updated_at=now();
 elsif operation='publish' then
  delete from public.cv_headers where handle=slug;
  insert into public.cv_profiles(handle,profile) values(slug,snapshot)
  on conflict(handle) do update set profile=excluded.profile;
 elsif operation='unpublish' then
  delete from public.cv_profiles where handle=slug;
  delete from public.cv_headers where handle=slug;
 end if;
 return slug;
end;
$$;
revoke all on function public.cv_change(text,text,text,jsonb) from public,anon;
grant execute on function public.cv_change(text,text,text,jsonb) to authenticated;
