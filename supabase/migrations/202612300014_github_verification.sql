-- Optional GitHub account-control proof. No GitHub credentials or OAuth scopes.
create schema cv_verification;
revoke all on schema cv_verification from public,anon,authenticated;
grant usage on schema cv_verification to anon,authenticated;

create table cv_verification.github_challenges (
 owner_id uuid primary key references auth.users(id) on delete cascade,
 login text check(login ~ '^[a-z0-9][a-z0-9-]{0,38}$'),
 code text check(code ~ '^humansdb-verify-[a-f0-9]{32}$'),
 expires_at timestamptz,
 issued_at timestamptz,
 last_attempt_at timestamptz
);
create table cv_verification.github_proofs (
 owner_id uuid primary key references auth.users(id) on delete cascade,
 github_id text not null unique check(github_id ~ '^[1-9][0-9]{0,19}$'),
 login text not null check(login ~ '^[a-z0-9][a-z0-9-]{0,38}$'),
 verified_at timestamptz not null
);
alter table cv_verification.github_challenges enable row level security;
alter table cv_verification.github_proofs enable row level security;
revoke all on all tables in schema cv_verification from public,anon,authenticated;

-- The client cannot supply proof data. Only this fixed public GitHub API request can establish it.
create function cv_verification.github_identity(login text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare response extensions.http_response; doc jsonb;
begin
 if login is null or login !~ '^[a-z0-9][a-z0-9-]{0,38}$' then return null; end if;
 begin
  select * into response from extensions.http((
   'GET','https://api.github.com/users/'||login,
   array[extensions.http_header('User-Agent','humansDB-public-verification'),
         extensions.http_header('Accept','application/vnd.github+json')],
   null,null
  )::extensions.http_request);
  if response.status<>200 then return null; end if;
  doc:=response.content::jsonb;
 exception when others then return null;
 end;
 if doc->>'type' is distinct from 'User' or lower(doc->>'login') is distinct from login
    or coalesce(doc->>'id','') !~ '^[1-9][0-9]{0,19}$' then return null; end if;
 return jsonb_build_object('id',doc->>'id','bio',doc->>'bio');
end;
$$;
revoke all on function cv_verification.github_identity(text) from public,anon,authenticated;

create function cv_verification.github_action(action text, github_login text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 caller uuid:=auth.uid();
 requested text:=lower(trim(github_login));
 state cv_verification.github_challenges%rowtype;
 proof cv_verification.github_proofs%rowtype;
 external_data jsonb;
 stamp timestamptz:=clock_timestamp();
begin
 if caller is null or not exists(select 1 from auth.sessions s where s.user_id=caller
      and s.id::text=(auth.jwt()->>'session_id')
      and (s.not_after is null or s.not_after>now())) then
  raise exception 'Sign in again' using errcode='42501';
 end if;
 if action is null or action not in ('status','start','confirm','revoke') then raise exception 'Invalid action'; end if;
 -- Serialize operations for this account; retain rate-limit timestamps across revocation.
 perform pg_advisory_xact_lock(hashtextextended(caller::text,0));
 select * into state from cv_verification.github_challenges where owner_id=caller;
 select * into proof from cv_verification.github_proofs where owner_id=caller;
 if action='status' then
  return jsonb_build_object('status','ready','verified_login',proof.login,'verified_at',proof.verified_at,
   'challenge',case when state.code is not null and state.expires_at>stamp then
    jsonb_build_object('login',state.login,'code',state.code,'expires_at',state.expires_at) else null end);
 end if;
 if action='revoke' then
  delete from cv_verification.github_proofs where owner_id=caller;
  update cv_verification.github_challenges set code=null,login=null,expires_at=null where owner_id=caller;
  return jsonb_build_object('status','revoked');
 end if;
 if action='start' then
  if requested is null or requested !~ '^[a-z0-9][a-z0-9-]{0,38}$' then return jsonb_build_object('status','invalid_login'); end if;
  if state.code is not null and state.login=requested and state.expires_at>stamp then
   return jsonb_build_object('status','challenge','challenge',jsonb_build_object('login',state.login,'code',state.code,'expires_at',state.expires_at));
  end if;
  if state.issued_at>stamp-interval '30 seconds' then return jsonb_build_object('status','retry_later'); end if;
  insert into cv_verification.github_challenges(owner_id,login,code,expires_at,issued_at)
  values(caller,requested,'humansdb-verify-'||encode(extensions.gen_random_bytes(16),'hex'),stamp+interval '10 minutes',stamp)
  on conflict(owner_id) do update set login=excluded.login,code=excluded.code,expires_at=excluded.expires_at,issued_at=excluded.issued_at
  returning * into state;
  return jsonb_build_object('status','challenge','challenge',jsonb_build_object('login',state.login,'code',state.code,'expires_at',state.expires_at));
 end if;
 if state.code is null or state.expires_at<=stamp then return jsonb_build_object('status','expired'); end if;
 if state.last_attempt_at>stamp-interval '20 seconds' then return jsonb_build_object('status','retry_later'); end if;
 update cv_verification.github_challenges set last_attempt_at=stamp where owner_id=caller;
 external_data:=cv_verification.github_identity(state.login);
 if external_data is null then return jsonb_build_object('status','github_unavailable'); end if;
 if state.expires_at<=clock_timestamp() then return jsonb_build_object('status','expired'); end if;
 if position(state.code in coalesce(external_data->>'bio',''))=0 then return jsonb_build_object('status','code_not_found'); end if;
 begin
  insert into cv_verification.github_proofs(owner_id,github_id,login,verified_at)
  values(caller,external_data->>'id',state.login,clock_timestamp())
  on conflict(owner_id) do update set github_id=excluded.github_id,login=excluded.login,verified_at=excluded.verified_at
  returning * into proof;
 exception when unique_violation then return jsonb_build_object('status','already_linked');
 end;
 update cv_verification.github_challenges set code=null,login=null,expires_at=null where owner_id=caller;
 return jsonb_build_object('status','verified','verified_login',proof.login,'verified_at',proof.verified_at);
end;
$$;
revoke all on function cv_verification.github_action(text,text) from public,anon,authenticated;
grant execute on function cv_verification.github_action(text,text) to authenticated;

-- Intentionally public minimal proof metadata, only for a matching *currently public* CV.
-- GitHub's numeric user ID is public; consumers must compare it to the current GitHub response.
create function cv_verification.public_proof(public_handle text)
returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('github_id',v.github_id,'login',v.login,'verified_at',v.verified_at)
 from cv_verification.github_proofs v
 join public.cv_handles h on h.owner_id=v.owner_id
 join public.cv_profiles p on p.handle=h.handle
 where h.handle=lower(public_handle)
 and not exists(select 1 from public.cv_headers r where r.handle=h.handle)
 and lower(trim(p.profile->>'github')) in ('https://github.com/'||v.login,'https://github.com/'||v.login||'/');
$$;
revoke all on function cv_verification.public_proof(text) from public,anon,authenticated;
grant execute on function cv_verification.public_proof(text) to anon,authenticated;

create function public.github_verification_action(action text, github_login text default null)
returns jsonb language sql security invoker set search_path='' as $$
 select cv_verification.github_action(action,github_login);
$$;
revoke all on function public.github_verification_action(text,text) from public,anon,authenticated;
grant execute on function public.github_verification_action(text,text) to authenticated;

create function public.github_verification_for(public_handle text)
returns jsonb language sql stable security invoker set search_path='' as $$
 select cv_verification.public_proof(public_handle);
$$;
revoke all on function public.github_verification_for(text) from public,anon,authenticated;
grant execute on function public.github_verification_for(text) to anon,authenticated;
