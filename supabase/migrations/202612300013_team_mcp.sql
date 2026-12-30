create table cv_private.teams(
 id uuid primary key default gen_random_uuid(),
 owner uuid unique not null references auth.users(id) on delete cascade,
 email text not null, organization text not null check(length(organization) between 2 and 80),
 state text not null default 'pending' check(state in ('pending','approved','declined','revoked')),
 requested timestamptz not null default now(),
 token_hash bytea unique, expires timestamptz
);
create table cv_private.shared_cvs(
 handle text primary key references public.cv_headers(handle) on update cascade on delete cascade,
 snapshot jsonb not null check(jsonb_typeof(snapshot)='object' and octet_length(snapshot::text)<=1048576)
);
alter table cv_private.teams enable row level security;
alter table cv_private.shared_cvs enable row level security;
revoke all on cv_private.teams,cv_private.shared_cvs from public,anon,authenticated;

-- Account operations are bound to a live session. Never accept a caller-supplied owner.
create function cv_private.team_action(action text, input jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 uid uuid:=auth.uid();
 address text;
 credential text;
 slug text;
 doc jsonb;
 result jsonb;
begin
 select u.email into address from auth.users u join auth.sessions s on s.user_id=u.id
 where u.id=uid and s.id=(auth.jwt()->>'session_id')::uuid and (s.not_after is null or s.not_after>now())
 and u.email_confirmed_at is not null and u.deleted_at is null and (u.banned_until is null or u.banned_until<=now());
 if address is null then raise insufficient_privilege; end if;
 if action='request' then
  insert into cv_private.teams(owner,email,organization) values(uid,address,btrim(input->>'organization'));
 elsif action='rotate' then
  credential:='hdb_'||encode(extensions.gen_random_bytes(32),'hex');
  update cv_private.teams set token_hash=extensions.digest(credential,'sha256'),expires=now()+interval '90 days'
   where owner=uid and email=address and state='approved';
  if not found then raise insufficient_privilege; end if;
  return jsonb_build_object('key',credential);
 elsif action='disable' then
  update cv_private.teams set token_hash=null,expires=null where owner=uid;
 elsif action in ('list','approve','decline','revoke') then
  if not exists(select from cv_private.admins where user_id=uid) then raise insufficient_privilege; end if;
  if action<>'list' then
   update cv_private.teams set state=case action when 'approve' then 'approved' when 'decline' then 'declined' else 'revoked' end,
    token_hash=null,expires=null
    where id=(input->>'id')::uuid and state=case when action='revoke' then 'approved' else 'pending' end;
   if not found then raise exception 'Request changed'; end if;
  end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id',id,'organization',organization,'email',email,'state',state,'requested',requested,'expires',expires)
    order by (state='pending') desc,requested desc) from cv_private.teams where state in ('pending','approved')),'[]'::jsonb);
 elsif action in ('share','stop','shared','own') then
  select handle into slug from public.cv_handles where owner_id=uid for update;
  if action='shared' then return to_jsonb(exists(select from cv_private.shared_cvs where handle=slug)); end if;
  if action='own' then return (select snapshot from cv_private.shared_cvs where handle=slug); end if;
  if slug is null or slug is distinct from (input->>'handle') then raise insufficient_privilege; end if;
  if action='stop' then
   delete from cv_private.shared_cvs where handle=slug;
  else
   doc:=input->'snapshot';
   if (input->'consent') is distinct from 'true'::jsonb or jsonb_typeof(doc) is distinct from 'object'
    or coalesce(length(trim(doc->>'person')),0) not between 1 and 80
    or (doc-array['person','role','location','country','time_zone','contact','github','website','x','bio','skills','next','type','setting','jobs','projects','education','photo'])<>'{}'::jsonb
    or jsonb_typeof(doc->'jobs') is distinct from 'array' or jsonb_typeof(doc->'projects') is distinct from 'array'
    or jsonb_typeof(doc->'education') is distinct from 'array' then raise exception 'Invalid CV'; end if;
   perform public.cv_change(slug,slug,'private',doc);
   insert into cv_private.shared_cvs(handle,snapshot) values(slug,doc)
    on conflict(handle) do update set snapshot=excluded.snapshot;
  end if;
  return 'true'::jsonb;
 elsif action<>'status' then raise insufficient_privilege;
 end if;
 select jsonb_build_object('state',state,'organization',organization,'expires',expires) into result from cv_private.teams where owner=uid and email=address;
 return coalesce(result,'{}'::jsonb);
end $$;
revoke all on function cv_private.team_action(text,jsonb) from public,anon,authenticated;
grant execute on function cv_private.team_action(text,jsonb) to authenticated;
create function public.team_action(action text,input jsonb default '{}') returns jsonb
language sql security invoker set search_path='' as $$select cv_private.team_action(action,input)$$;
revoke all on function public.team_action(text,jsonb) from public,anon,authenticated;
grant execute on function public.team_action(text,jsonb) to authenticated;

-- Legacy header-only saves withdraw any prior consent. Removing the header cascades too.
create function cv_private.reset_sharing() returns trigger language plpgsql security definer set search_path='' as $$
begin
 delete from cv_private.shared_cvs where handle=new.handle;
 return new;
end $$;
revoke all on function cv_private.reset_sharing() from public,anon,authenticated;
create trigger reset_mcp_sharing after update of updated_at on public.cv_headers for each row execute function cv_private.reset_sharing();

-- Revalidate the credential on every call. No unapproved or historical private snapshots.
create schema cv_mcp;
revoke all on schema cv_mcp from public,anon,authenticated;
create function cv_mcp.team_read(credential text, target text, filters jsonb, after_handle text, page_size int)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare answer jsonb;
begin
 if credential is null or credential !~ '^hdb_[0-9a-f]{64}$' or not exists(
  select from cv_private.teams t join auth.users u on u.id=t.owner
   where t.token_hash=extensions.digest(credential,'sha256') and t.state='approved' and t.expires>now()
    and u.email=t.email and u.email_confirmed_at is not null and u.deleted_at is null and (u.banned_until is null or u.banned_until<=now())
 ) then raise insufficient_privilege; end if;
 if target='' then return 'true'::jsonb; end if;
 if target is not null then
  select snapshot-'photo' into answer from cv_private.shared_cvs where handle=target;
  if found then return jsonb_build_object('private',true,'profile',answer); end if;
  select profile-'photo' into answer from public.cv_profiles p where p.handle=target and not exists(select from public.cv_headers c where c.handle=p.handle);
  if found then return jsonb_build_object('private',false,'profile',answer); end if;
  return null;
 end if;
 with visible as (
  select handle,profile,false as restricted from public.cv_profiles p where not exists(select from public.cv_headers c where c.handle=p.handle)
  union all select handle,snapshot,true from cv_private.shared_cvs
 ), candidates as (
  select p.restricted,p.handle as slug,p.profile as d,
    array(select trim(token) from regexp_split_to_table(p.profile->>'skills', E'[,;•|\n]') token where trim(token)<>'') tags
  from visible p where p.handle > after_handle
 )
 , matches as (
 select restricted as private,slug as handle,d->>'person' as person,d->>'role' as role,d->>'location' as location,
 d->>'country' as country,d->>'time_zone' as time_zone,tags as skills,d->>'type' as job_type,d->>'setting' as work_setting,d->>'next' as wants
 from candidates
 where not exists (
   select from jsonb_each_text(filters) f
   where f.key in ('role','location','country','time_zone','type','setting','next')
    and strpos(lower(coalesce(d->>f.key,'')),lower(f.value))=0
 )
 and not exists (
  select from jsonb_array_elements_text(filters->'skills') requested
  where not exists (select from unnest(tags) skill where lower(skill)=lower(requested))
 )
 and not exists (
  select from jsonb_array_elements_text(filters->'terms') term
  where strpos(lower(concat_ws(' ',slug,d->>'person',d->>'role',d->>'location',d->>'country',d->>'bio',
    d->>'skills',d->>'type',d->>'setting',d->>'next',
    (select string_agg(concat_ws(' ',item->>'company',item->>'title',item->>'result',item->>'dates',
      item->>'name',item->>'description',item->>'school',item->>'study'),' ')
     from jsonb_array_elements(coalesce(d->'jobs','[]')||coalesce(d->'projects','[]')||coalesce(d->'education','[]')) item)
  )),lower(term))=0
 )
 order by slug limit greatest(1,least(page_size,51))
 ) select coalesce(jsonb_agg(m order by m.handle),'[]'::jsonb) into answer from matches m;
 return answer;
end $$;
revoke all on function cv_mcp.team_read(text,text,jsonb,text,int) from public,anon,authenticated;
grant usage on schema cv_mcp to anon;
grant execute on function cv_mcp.team_read(text,text,jsonb,text,int) to anon;
create function public.team_read(credential text,target text,filters jsonb default '{}',after_handle text default '',page_size int default 10)
returns jsonb language sql stable security invoker set search_path='' as $$
 select cv_mcp.team_read(credential,target,filters,after_handle,page_size)
$$;
revoke all on function public.team_read(text,text,jsonb,text,int) from public,anon,authenticated;
grant execute on function public.team_read(text,text,jsonb,text,int) to anon;
