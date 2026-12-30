-- Independent of the deleted account. Retain only what's needed to send the receipt.
create table cv_mail.deletion_receipts (
 id uuid primary key default gen_random_uuid(),
 recipient text not null,
 handle text check(handle ~ '^[a-z0-9_-]{1,32}$'),
 created_at timestamptz not null default now(),
 due timestamptz not null default now(),
 attempts integer not null default 0,
 status integer
);
alter table cv_mail.deletion_receipts enable row level security;
revoke all on cv_mail.deletion_receipts from public,anon,authenticated;
create index deletion_receipts_due on cv_mail.deletion_receipts(due);

create function cv_mail.deletion_payload(recipient text,slug text) returns jsonb
language sql stable set search_path='' as $$
 select jsonb_build_object(
  'from',cv_mail.sender(), 'to',jsonb_build_array(recipient),
  'subject','Your humansDB account has been deleted',
  'text','Your humansDB account has been deleted.'||release_note||
    E'\n\nIf you didn’t request this, contact us at '||cv_mail.site_origin()||'/support.',
  'html','<div style="max-width:480px;margin:32px auto;padding:0 20px;color:#38383d;font:16px/1.5 Arial,sans-serif">
    <div style="padding-bottom:20px;border-bottom:1px solid #dedee1;font:bold 23px Menlo,monospace;letter-spacing:-1.5px">humansDB</div>
    <h1 style="font-size:28px;line-height:1.2;letter-spacing:-1px;margin:28px 0 14px">Your account has been deleted.</h1>'||
    case when release_note='' then '' else '<p>'||release_note||'</p>' end||
    '<p style="border-top:1px solid #dedee1;padding-top:18px;margin-top:28px;font-size:14px;color:#62626a">If you didn’t request this, <a style="color:#38383d" href="'||cv_mail.site_origin()||'/support">contact support</a>.</p></div>'
 )
 from (select case when slug ~ '^[a-z0-9_-]{1,32}$' then ' Your username @'||slug||' has been released.' else '' end release_note) t
$$;
revoke all on function cv_mail.deletion_payload(text,text) from public,anon,authenticated;

create or replace function cv_private.delete_self(expected_account uuid, confirmation text)
returns boolean language plpgsql security definer set search_path='' as $$
declare
 caller uuid := auth.uid();
 slug text;
 address text;
begin
 if caller is null or expected_account is distinct from caller
    or confirmation is distinct from 'DELETE'
    or not exists(select from auth.sessions s where s.user_id=caller
      and s.id=(auth.jwt()->>'session_id')::uuid
      and (s.not_after is null or s.not_after>now())) then
   raise exception 'Sign in again and confirm account deletion' using errcode='42501';
 end if;
 select handle into slug from public.cv_handles where owner_id=caller for update;
 -- Cascades delete sessions, drafts, handles, snapshots, headers and mail records.
 delete from auth.users where id=caller
 returning case when email_confirmed_at is not null then nullif(email,'') end into address;
 if not found then raise exception 'Account unavailable'; end if;
 if address is not null and cv_mail.mail_ready() then
  insert into cv_mail.deletion_receipts(recipient,handle) values(address,slug);
 end if;
 return true;
end;
$$;
revoke all on function cv_private.delete_self(uuid,text) from public,anon,authenticated;
grant execute on function cv_private.delete_self(uuid,text) to authenticated;

create function cv_mail.deliver_deletions() returns integer
language plpgsql security invoker set search_path='' as $$
declare
 r cv_mail.deletion_receipts%rowtype;
 token text;
 code integer;
 sent integer:=0;
begin
 delete from cv_mail.deletion_receipts where created_at<now()-interval '23 hours';
 if not cv_mail.mail_ready() then return 0; end if;
 if not exists(select from cv_mail.deletion_receipts where due<=now() and attempts<8) then return 0; end if;
 select decrypted_secret into token from vault.decrypted_secrets where name='humansdb_publish_resend';
 if token is null then return 0; end if;
 for r in select * from cv_mail.deletion_receipts where due<=now() and attempts<8 order by due limit 5 for update skip locked loop
  begin
   select status into code from extensions.http((
    'POST','https://api.resend.com/emails',
    array[extensions.http_header('Authorization','Bearer '||token),
          extensions.http_header('Idempotency-Key','cv-delete/'||r.id::text)],
    'application/json',cv_mail.deletion_payload(r.recipient,r.handle)::text
   )::extensions.http_request);
  exception when others then code:=0;
  end;
  if code between 200 and 299 then
   delete from cv_mail.deletion_receipts where id=r.id;
   sent:=sent+1;
  elsif r.attempts>=7 then
   delete from cv_mail.deletion_receipts where id=r.id;
  else
   update cv_mail.deletion_receipts set status=code,attempts=attempts+1,due=now()+interval '1 minute'*(1<<attempts) where id=r.id;
  end if;
 end loop;
 return sent;
end;
$$;
revoke all on function cv_mail.deliver_deletions() from public,anon,authenticated;
-- Scheduling is explicit opt-in; see README.md.
