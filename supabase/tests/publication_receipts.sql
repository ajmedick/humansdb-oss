-- Administrator regression test. All changes are rolled back. No HTTP calls.
begin;
insert into cv_mail.settings(singleton,site_origin,sender_email,mail_enabled) values(true,'https://instance.example','sender@example.invalid',true) on conflict(singleton) do update set site_origin=excluded.site_origin,sender_email=excluded.sender_email,mail_enabled=true;
do $$
declare
 sample public.cv_handles%rowtype;
 snapshot jsonb;
 receipt uuid;
 renamed text := 'test-' || left(gen_random_uuid()::text,16);
 message jsonb;
begin
 insert into auth.users(id) values(gen_random_uuid()) returning id into sample.owner_id;
 sample.handle:='sample-'||left(sample.owner_id::text,8);
 insert into public.cv_handles(owner_id,handle) values(sample.owner_id,sample.handle);
 insert into public.cv_profiles(handle,profile) values(sample.handle,'{"person":"Synthetic Fixture"}');
 insert into cv_mail.published_accounts(owner_id) values(sample.owner_id) on conflict do nothing;
 perform set_config('request.jwt.claim.sub',sample.owner_id::text,true);
 select profile into snapshot from public.cv_profiles where handle=sample.handle;
 assert not has_schema_privilege('anon','cv_mail','usage');
 assert not has_schema_privilege('authenticated','cv_mail','usage');
 assert exists(select from cv_mail.published_accounts where owner_id=sample.owner_id);
 perform public.cv_change(sample.handle,sample.handle,'publish',snapshot);
 assert not exists(select from cv_mail.receipts where owner_id=sample.owner_id);

 -- Rehearse a new account with no previous publication.
 perform public.cv_change(sample.handle,sample.handle,'unpublish');
 delete from cv_mail.published_accounts where owner_id=sample.owner_id;
 perform public.cv_change(sample.handle,sample.handle,'private',jsonb_build_object('person','Test'));
 assert not exists(select from cv_mail.published_accounts where owner_id=sample.owner_id);
 perform public.cv_change(sample.handle,sample.handle,'publish',snapshot);
 select id into strict receipt from cv_mail.receipts where owner_id=sample.owner_id;
 message:=cv_mail.payload('test@example.invalid',sample.handle);
 assert strpos(message->>'html','https://instance.example/'||sample.handle)>0;
 assert length(message->>'text')-length(replace(message->>'text','✓',''))=3;
 perform public.cv_change(sample.handle,sample.handle,'publish',snapshot||'{"role":"Edited"}'::jsonb);
 assert (select id from cv_mail.receipts where owner_id=sample.owner_id)=receipt;

 -- Simulate successful delivery, then switch visibility, rename and republish.
 delete from cv_mail.receipts where id=receipt;
 perform public.cv_change(sample.handle,sample.handle,'private',jsonb_build_object('person','Test'));
 perform public.cv_change(sample.handle,sample.handle,'publish',snapshot);
 perform public.cv_change(sample.handle,sample.handle,'unpublish');
 perform public.cv_change(sample.handle,renamed,'publish',snapshot);
 assert not exists(select from cv_mail.receipts where owner_id=sample.owner_id);
 assert exists(select from cv_mail.published_accounts where owner_id=sample.owner_id);
end;
$$;
rollback;
