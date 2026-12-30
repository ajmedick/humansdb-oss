create schema cv_private;
revoke all on schema cv_private from public,anon,authenticated;
grant usage on schema cv_private to authenticated;

-- The arguments only guard against a changed session. The JWT determines the target.
create function cv_private.delete_self(expected_account uuid, confirmation text)
returns boolean language plpgsql security definer set search_path='' as $$
declare
 caller uuid := auth.uid();
begin
 if caller is null or expected_account is distinct from caller
    or confirmation is distinct from 'DELETE'
    or not exists(select from auth.sessions s where s.user_id=caller
      and s.id=(auth.jwt()->>'session_id')::uuid
      and (s.not_after is null or s.not_after>now())) then
   raise exception 'Sign in again and confirm account deletion' using errcode='42501';
 end if;
 -- Cascades delete sessions, drafts, handles, snapshots, headers and mail records.
 delete from auth.users where id=caller;
 if not found then raise exception 'Account unavailable'; end if;
 return true;
end;
$$;
revoke all on function cv_private.delete_self(uuid,text) from public,anon,authenticated;
grant execute on function cv_private.delete_self(uuid,text) to authenticated;

create function public.delete_my_account(expected_account uuid, confirmation text)
returns boolean language sql security invoker set search_path='' as $$
 select cv_private.delete_self(expected_account,confirmation);
$$;
revoke all on function public.delete_my_account(uuid,text) from public,anon,authenticated;
grant execute on function public.delete_my_account(uuid,text) to authenticated;
