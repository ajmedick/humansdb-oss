-- Transactional outbox. No HTTP requests on the publish path.
create extension if not exists pg_cron;
create extension if not exists http with schema extensions;
create schema cv_mail;
revoke all on schema cv_mail from public, anon, authenticated;
-- Explicit per-instance settings. No row or enabled jobs on fresh installs.
create table cv_mail.settings (
 singleton boolean primary key default true check(singleton),
 site_origin text not null check(site_origin ~ '^https://[a-zA-Z0-9.-]+(:[0-9]+)?$'),
 sender_email text not null check(sender_email ~ '^[a-zA-Z0-9._+-]+@[a-zA-Z0-9.-]+[.][a-zA-Z]+$'),
 notification_email text check(notification_email ~ '^[a-zA-Z0-9._+-]+@[a-zA-Z0-9.-]+[.][a-zA-Z]+$'),
 mail_enabled boolean not null default false,
 monitoring_enabled boolean not null default false
);
alter table cv_mail.settings enable row level security;
revoke all on cv_mail.settings from public,anon,authenticated;
create function cv_mail.site_origin() returns text language sql stable set search_path='' as $$
 select coalesce((select site_origin from cv_mail.settings where singleton),'https://instance.example')
$$;
create function cv_mail.sender() returns text language sql stable set search_path='' as $$
 select 'humansDB <'||coalesce((select sender_email from cv_mail.settings where singleton),'sender@example.invalid')||'>'
$$;
create function cv_mail.mail_ready() returns boolean language sql stable set search_path='' as $$
 select coalesce((select mail_enabled from cv_mail.settings where singleton),false)
$$;
revoke all on function cv_mail.site_origin(),cv_mail.sender(),cv_mail.mail_ready() from public,anon,authenticated;
create table cv_mail.receipts (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id) on delete cascade,
 handle text not null,
 created_at timestamptz not null default now(),
 due timestamptz not null default now(),
 attempts integer not null default 0,
 status integer
);
create index receipts_due on cv_mail.receipts(due);
create index receipts_owner on cv_mail.receipts(owner_id);
alter table cv_mail.receipts enable row level security;
revoke all on cv_mail.receipts from public, anon, authenticated;

create function cv_mail.enqueue() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is not null and cv_mail.mail_ready() then
  insert into cv_mail.receipts(owner_id,handle)
  select owner_id,handle from public.cv_handles
  where handle=new.handle and owner_id=auth.uid()
    and not exists(select from public.cv_headers where handle=new.handle);
 end if;
 return new;
end;
$$;
revoke all on function cv_mail.enqueue() from public,anon,authenticated;
create trigger publish_receipt after insert or update of profile on public.cv_profiles
 for each row execute function cv_mail.enqueue();

create function cv_mail.payload(recipient text,slug text) returns jsonb
language sql stable strict set search_path='' as $$
 select jsonb_build_object(
  'from',cv_mail.sender(), 'to',jsonb_build_array(recipient),
  'subject','Your CV is public · humansDB',
  'text',replace(replace($plain$Your CV is public

✓ Search metadata and share preview ready
✓ Listed in the humansDB sitemap
✓ Searchable on humansDB and through MCP

View your CV at https://instance.example/{slug}

Google decides whether and when your CV appears in search results.
Manage visibility at https://instance.example/signin.html or get help at https://instance.example/support.$plain$,'{slug}',slug),'https://instance.example',cv_mail.site_origin()),
  'html',replace(replace($html$<table role="presentation" width="100%" style="background:#fff;color:#38383d;font:16px/1.55 Arial,sans-serif"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" style="max-width:500px;text-align:left;color:#38383d">
<tr><td style="padding-bottom:20px;border-bottom:1px solid #dedee1;font:bold 23px Menlo,monospace;letter-spacing:-1.5px">humansDB</td></tr>
<tr><td style="padding:28px 0">
<h1 style="font:700 30px/1.2 Arial,sans-serif;letter-spacing:-1px;margin:0 0 18px">Your CV is public</h1>
<div style="font:15px/1.8 Arial,sans-serif">
<span style="color:#327058">✓</span> Search metadata and share preview ready<br>
<span style="color:#327058">✓</span> Listed in the humansDB sitemap<br>
<span style="color:#327058">✓</span> Searchable on humansDB and through MCP</div>
<p style="margin:24px 0 12px"><a href="https://instance.example/{slug}" style="display:inline-block;background:#38383d;color:white;text-decoration:none;border-radius:6px;padding:12px 20px">View your CV ↗</a></p>
<a style="color:#57575d;font:14px Arial,sans-serif" href="https://instance.example/{slug}">https://instance.example/{slug}</a>
<p style="color:#62626a;font:14px/1.5 Arial,sans-serif;margin:20px 0 0">Google decides whether and when your CV appears in search results.</p></td></tr>
<tr><td style="padding-top:18px;border-top:1px solid #dedee1;font:14px Arial,sans-serif"><a style="color:#56565b" href="https://instance.example/signin.html">Manage visibility</a> · <a style="color:#56565b" href="https://instance.example/support">Support</a></td></tr>
</table></td></tr></table>$html$,'{slug}',slug),'https://instance.example',cv_mail.site_origin())
 )
$$;
revoke all on function cv_mail.payload(text,text) from public,anon,authenticated;

create function cv_mail.deliver() returns integer
language plpgsql security invoker set search_path='' as $$
declare
 r cv_mail.receipts%rowtype;
 recipient text;
 token text;
 code integer;
 sent integer:=0;
begin
 delete from cv_mail.receipts where created_at<now()-interval '23 hours';
 if not cv_mail.mail_ready() then return 0; end if;
 if not exists(select from cv_mail.receipts where due<=now() and attempts<8) then return 0; end if;
 select decrypted_secret into token from vault.decrypted_secrets where name='humansdb_publish_resend';
 if token is null then return 0; end if;
 for r in select * from cv_mail.receipts where due<=now() and attempts<8 order by due limit 5 for update skip locked loop
  select u.email into recipient from auth.users u
   join public.cv_handles h on h.owner_id=u.id join public.cv_profiles p on p.handle=h.handle
   where u.id=r.owner_id and u.email_confirmed_at is not null and h.handle=r.handle
    and not exists(select from public.cv_headers where handle=r.handle);
  if recipient is null then delete from cv_mail.receipts where id=r.id; continue; end if;
  begin
   select status into code from extensions.http((
    'POST','https://api.resend.com/emails',
    array[extensions.http_header('Authorization','Bearer '||token),
          extensions.http_header('Idempotency-Key','cv-publish/'||r.id::text)],
    'application/json',cv_mail.payload(recipient,r.handle)::text
   )::extensions.http_request);
  exception when others then code:=0;
  end;
  if code between 200 and 299 then
   delete from cv_mail.receipts where id=r.id;
   sent:=sent+1;
  else
   update cv_mail.receipts set status=code,attempts=attempts+1,due=now()+interval '1 minute'*(1<<attempts) where id=r.id;
  end if;
 end loop;
 return sent;
end;
$$;
revoke all on function cv_mail.deliver() from public,anon,authenticated;
-- Scheduling is explicit opt-in; see README.md.
