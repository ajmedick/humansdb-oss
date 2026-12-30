-- Disposable fixtures only. No real account identifiers or outbound mail.
begin;
insert into cv_mail.settings(singleton,site_origin,sender_email,mail_enabled) values(true,'https://instance.example','sender@example.invalid',true) on conflict(singleton) do update set site_origin=excluded.site_origin,sender_email=excluded.sender_email,mail_enabled=true;
select set_config('test.owner',gen_random_uuid()::text,true),
       set_config('test.other',gen_random_uuid()::text,true),
       set_config('test.session',gen_random_uuid()::text,true),
       set_config('test.slug','del-'||left(gen_random_uuid()::text,18),true);
do $$
declare
 a uuid:=current_setting('test.owner')::uuid;
 b uuid:=current_setting('test.other')::uuid;
 s text:=current_setting('test.slug');
begin
 assert not has_function_privilege('anon','public.delete_my_account(uuid,text)','EXECUTE');
 insert into auth.users(id) values(a),(b);
 update auth.users set email=a::text||'@example.invalid',email_confirmed_at=now() where id=a;
 insert into auth.sessions(id,user_id) values(current_setting('test.session')::uuid,a);
 insert into public.cv_handles(owner_id,handle) values(a,s);
 insert into public.cv_drafts(owner_id,document) values(a,'{"person":"Fixture","photo":"test"}');
 insert into public.cv_profiles(handle,profile) values(s,'{"person":"Fixture"}');
 insert into public.cv_headers(handle,person) values(s,'Fixture');
 insert into cv_mail.receipts(owner_id,handle) values(a,s);
 insert into cv_mail.published_accounts(owner_id) values(a);
end $$;
set local role authenticated;
do $$
declare
 a uuid:=current_setting('test.owner')::uuid;
 b uuid:=current_setting('test.other')::uuid;
begin
 perform set_config('request.jwt.claim.sub',a::text,true);
 perform set_config('request.jwt.claims',json_build_object('sub',a,'session_id',gen_random_uuid())::text,true);
 begin perform public.delete_my_account(a,'DELETE'); raise exception 'Invalid session accepted';
 exception when insufficient_privilege then null; end;
 perform set_config('request.jwt.claims',json_build_object('sub',a,'session_id',current_setting('test.session'))::text,true);
 begin perform public.delete_my_account(b,'DELETE'); raise exception 'Wrong owner accepted';
 exception when insufficient_privilege then null; end;
 begin perform public.delete_my_account(a,'delete'); raise exception 'Missing confirmation accepted';
 exception when insufficient_privilege then null; end;
 perform public.delete_my_account(a,'DELETE');
end $$;
reset role;
do $$
declare
 a uuid:=current_setting('test.owner')::uuid;
 b uuid:=current_setting('test.other')::uuid;
 s text:=current_setting('test.slug');
begin
 assert not exists(select from auth.users where id=a);
 assert not exists(select from auth.sessions where user_id=a);
 assert not exists(select from public.cv_drafts where owner_id=a);
 assert not exists(select from public.cv_profiles where handle=s);
 assert not exists(select from public.cv_headers where handle=s);
 assert not exists(select from cv_mail.receipts where owner_id=a);
 assert not exists(select from cv_mail.published_accounts where owner_id=a);
 assert (select count(*) from cv_mail.deletion_receipts where recipient=a::text||'@example.invalid' and handle=s)=1;
 assert strpos(cv_mail.deletion_payload('fixture@example.invalid',s)->>'html','@'||s)>0;
 assert not has_table_privilege('authenticated','cv_mail.deletion_receipts','select');
 insert into public.cv_handles(owner_id,handle) values(b,s);
end $$;
do $$
declare
 u uuid:=gen_random_uuid();
 sid uuid:=gen_random_uuid();
 address text:=u::text||'@example.invalid';
begin
 insert into auth.users(id,email,email_confirmed_at) values(u,address,now());
 insert into auth.sessions(id,user_id) values(sid,u);
 perform set_config('request.jwt.claim.sub',u::text,true);
 perform set_config('request.jwt.claims',json_build_object('sub',u,'session_id',sid)::text,true);
 perform public.delete_my_account(u,'DELETE');
 assert (select count(*) from cv_mail.deletion_receipts where recipient=address and handle is null)=1;
 assert (cv_mail.deletion_payload(address,null)->>'text') not like '%username%';
end $$;
select 'account deletion and username reuse passed' as result;
rollback;
