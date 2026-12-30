begin;
do $$
declare
 a uuid:=gen_random_uuid(); sid uuid:=gen_random_uuid(); result jsonb;
begin
 assert not has_function_privilege('anon','public.admin_overview()','execute');
 assert not has_table_privilege('authenticated','cv_private.admins','insert');
 assert not has_function_privilege('authenticated','cv_private.check_services()','execute');
 insert into auth.users(id) values(a);
 insert into auth.sessions(id,user_id) values(sid,a);
 perform set_config('request.jwt.claim.sub',a::text,true);
 perform set_config('request.jwt.claims',json_build_object('sub',a,'session_id',sid)::text,true);
 set local role authenticated;
 begin perform public.admin_overview(); raise exception 'Non-owner access'; exception when insufficient_privilege then null; end;
 reset role;
 insert into cv_private.admins values(a);
 set local role authenticated;
 result:=public.admin_overview();
 assert jsonb_array_length(result->'days')=14;
 assert result->>'total' is not null;
 reset role;
 delete from auth.sessions where id=sid;
 set local role authenticated;
 begin perform public.admin_overview(); raise exception 'Expired session access'; exception when insufficient_privilege then null; end;
 reset role;
end $$;
select 'owner checks passed' as result;
rollback;
