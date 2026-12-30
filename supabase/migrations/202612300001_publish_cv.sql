-- A handle can exist without a public profile. Renames and deletions cascade.
create table public.cv_profiles (
 handle text primary key references public.cv_handles(handle) on update cascade on delete cascade,
 profile jsonb not null,
 constraint valid_profile check (
  jsonb_typeof(profile)='object' and octet_length(profile::text)<=1048576
  and coalesce(length(btrim(profile->>'person')),0) between 1 and 80
  and (profile - array['person','role','location','country','time_zone','contact','github','website','x','bio','skills','next','type','setting','jobs','projects','education','photo'])='{}'::jsonb
  and jsonb_array_length(profile->'jobs')<=3
  and jsonb_array_length(profile->'projects')<=2
  and jsonb_array_length(profile->'education')<=3
  and length(profile->>'bio')<=500
 )
);
alter table public.cv_profiles enable row level security;
revoke all on public.cv_profiles from public,anon,authenticated;
grant select on public.cv_profiles to anon,authenticated;
grant insert(handle,profile), update(profile), delete on public.cv_profiles to authenticated;
create policy published_read on public.cv_profiles for select to anon,authenticated using(true);
create policy publish_own on public.cv_profiles for insert to authenticated
 with check(handle in (select h.handle from public.cv_handles h where h.owner_id=(select auth.uid())));
create policy revise_own on public.cv_profiles for update to authenticated
 using(handle in (select h.handle from public.cv_handles h where h.owner_id=(select auth.uid())))
 with check(handle in (select h.handle from public.cv_handles h where h.owner_id=(select auth.uid())));
create policy withdraw_own on public.cv_profiles for delete to authenticated
 using(handle in (select h.handle from public.cv_handles h where h.owner_id=(select auth.uid())));

create function public.cv_change(previous_handle text, desired_handle text, operation text, snapshot jsonb default null)
returns text language plpgsql security invoker set search_path='' as $$
declare
 slug text := lower(trim(desired_handle));
begin
 if auth.uid() is null or operation is null or operation not in ('claim','publish','unpublish') then
  raise exception 'Invalid request';
 end if;
 if previous_handle is null then
  if operation='unpublish' then raise exception 'No handle'; end if;
  insert into public.cv_handles(handle) values (slug);
 else
  update public.cv_handles set handle=slug where owner_id=auth.uid() and handle=previous_handle;
  if not found then raise exception 'Profile changed. Reopen settings.'; end if;
 end if;
 if operation='publish' then
  insert into public.cv_profiles(handle,profile) values(slug,snapshot)
  on conflict(handle) do update set profile=excluded.profile;
 elsif operation='unpublish' then
  delete from public.cv_profiles where handle=slug;
 end if;
 return slug;
end;
$$;
revoke all on function public.cv_change(text,text,text,jsonb) from public,anon;
grant execute on function public.cv_change(text,text,text,jsonb) to authenticated;
