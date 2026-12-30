-- Poll verified accounts independently from Auth so email problems cannot block signups.
create table cv_mail.signup_alerts (
 user_id uuid primary key references auth.users(id) on delete cascade,
 stage text not null check(stage in ('waiting','notified','done')),
 created_at timestamptz not null default now(),
 due timestamptz not null default now(),
 attempts int not null default 0,
 status integer
);
alter table cv_mail.signup_alerts enable row level security;
revoke all on cv_mail.signup_alerts from public,anon,authenticated;
insert into cv_mail.signup_alerts(user_id,stage)
 select id,'done' from auth.users where email_confirmed_at is not null;

create function cv_mail.collect_signups() returns void language sql security invoker set search_path='' as $$
 insert into cv_mail.signup_alerts(user_id,stage,created_at)
 select u.id,'waiting',u.email_confirmed_at from auth.users u
 where u.email_confirmed_at is not null and u.deleted_at is null
 and not exists(select from cv_mail.signup_alerts a where a.user_id=u.id)
 on conflict do nothing
$$;
revoke all on function cv_mail.collect_signups() from public,anon,authenticated;

-- No CV content, auth email or private draft fields enter the alert.
create view cv_mail.signup_ready with (security_invoker=true) as
 select a.user_id,a.stage,a.due,a.attempts,a.status,
 case when c.handle is not null then 'Private' when p.handle is not null then 'Public' end visibility,
 case when c.handle is not null or p.handle is not null then h.handle end slug
 from cv_mail.signup_alerts a join auth.users u on u.id=a.user_id
 left join public.cv_handles h on h.owner_id=a.user_id
 left join public.cv_profiles p on p.handle=h.handle
 left join public.cv_headers c on c.handle=h.handle
 where a.stage<>'done' and u.email_confirmed_at is not null and u.deleted_at is null
 and (c.handle is not null or p.handle is not null
      or (a.stage='waiting' and a.created_at<=now()-interval '5 minutes'));
revoke all on cv_mail.signup_ready from public,anon,authenticated;

create function cv_mail.signup_payload(recipient text,slug text,visibility text,follow_up boolean)
returns jsonb language sql stable set search_path='' as $$
 with details as (
  select case when follow_up then 'New profile' else 'New signup' end as title,
    case when slug is null then 'No profile URL yet' else visibility end as label,
    cv_mail.site_origin()||'/'||coalesce(slug,'admin') as link
 )
 select jsonb_build_object('from',cv_mail.sender(),'to',jsonb_build_array(recipient),
  'subject',title||' · humansDB',
  'text',label||E'\n'||link,
  'html','<div style="max-width:480px;margin:32px auto;color:#38383d;font:16px/1.5 Arial,sans-serif">
  <div style="font:bold 23px Menlo,monospace;letter-spacing:-1.5px;border-bottom:1px solid #dedee1;padding-bottom:18px">humansDB</div>
  <p style="font:13px Menlo,monospace;color:#626269">// '||title||' · '||label||'</p>
  <a style="color:#38383d;font-size:20px;overflow-wrap:anywhere" href="'||link||'">'||
  case when slug is null then 'View dashboard' else cv_mail.site_origin()||'/'||slug end||' ↗</a></div>')
 from details
$$;
revoke all on function cv_mail.signup_payload(text,text,text,boolean) from public,anon,authenticated;

create function cv_mail.finish_signup(target uuid,has_profile boolean,code integer)
returns void language sql security invoker set search_path='' as $$
 update cv_mail.signup_alerts
 set status=code,
  stage=case when code between 200 and 299 then case when has_profile then 'done' else 'notified' end else stage end,
  attempts=case when code between 200 and 299 then 0 else attempts+1 end,
  due=case when code between 200 and 299 then now() else now()+interval '1 minute'*(1<<attempts) end
 where user_id=target
$$;
revoke all on function cv_mail.finish_signup(uuid,boolean,integer) from public,anon,authenticated;

create function cv_mail.deliver_signups() returns integer
language plpgsql security invoker set search_path='' as $$
declare
 r record;
 recipient text;
 token text;
 code integer;
 sent integer:=0;
begin
 if not cv_mail.mail_ready() then return 0; end if;
 perform cv_mail.collect_signups();
 if not exists(select from cv_mail.signup_ready where due<=now() and attempts<8) then return 0; end if;
 select notification_email into recipient from cv_mail.settings where singleton;
 if recipient is null then return 0; end if;
 select decrypted_secret into token from vault.decrypted_secrets where name='humansdb_publish_resend';
 if token is null then return 0; end if;
 for r in select v.* from cv_mail.signup_ready v join cv_mail.signup_alerts a using(user_id)
   where v.due<=now() and v.attempts<8 order by v.due limit 5 for update of a skip locked loop
  begin
   select status into code from extensions.http((
    'POST','https://api.resend.com/emails',
    array[extensions.http_header('Authorization','Bearer '||token),
          extensions.http_header('Idempotency-Key','signup/'||r.user_id::text||'/'||r.stage)],
    'application/json',cv_mail.signup_payload(recipient,r.slug,r.visibility,r.stage='notified')::text
   )::extensions.http_request);
  exception when others then code:=0;
  end;
  perform cv_mail.finish_signup(r.user_id,r.slug is not null,coalesce(code,0));
  if code between 200 and 299 then sent:=sent+1; end if;
 end loop;
 return sent;
end;
$$;
revoke all on function cv_mail.deliver_signups() from public,anon,authenticated;
-- Scheduling is explicit opt-in; see README.md.

create or replace function cv_private.overview() returns jsonb language plpgsql stable
security definer set search_path='' as $$
declare
 today date:=(now() at time zone 'America/Los_Angeles')::date;
begin
 if not exists(select from cv_private.admins a join auth.sessions s on s.user_id=a.user_id
  where a.user_id=auth.uid() and s.id=(auth.jwt()->>'session_id')::uuid and (s.not_after is null or s.not_after>now()))
 then raise exception 'Owner access required' using errcode='42501'; end if;
 return (
  with accounts as (
   select u.created_at, u.email_confirmed_at is not null as confirmed,
    left(u.email,1)||'…@'||split_part(u.email,'@',2) as masked,
    case when c.handle is not null then 'Private' when p.handle is not null then 'Public'
     when h.handle is not null then 'Unpublished' else 'No username' end as visibility,
    case when c.handle is null and p.handle is not null then h.handle end as handle
   from auth.users u left join public.cv_handles h on h.owner_id=u.id
   left join public.cv_profiles p on p.handle=h.handle left join public.cv_headers c on c.handle=h.handle
   where u.deleted_at is null
  ), days as (
   select (created_at at time zone 'America/Los_Angeles')::date as day,count(*) as n from accounts
   where created_at>=((today-13)::timestamp at time zone 'America/Los_Angeles') group by 1
  ), jobs as (
   select jobid,jobname,active from cron.job where jobname in
   ('humansdb-publication-receipts','humansdb-deletion-receipts','humansdb-service-checks','humansdb-signup-alerts')
  ), mail as (
   select 'Publication email' as service,created_at,attempts,status from cv_mail.receipts
   union all select 'Deletion email',created_at,attempts,status from cv_mail.deletion_receipts
   union all select 'Signup alert',due,attempts,status from cv_mail.signup_ready
  ), issues as (
   select at_time,service,code from cv_private.checks where code<>200 and at_time>now()-interval '7 days'
   union all select r.start_time,j.jobname,-2 from cron.job_run_details r join jobs j using(jobid)
    where r.status='failed' and r.start_time>now()-interval '7 days'
   union all select created_at,service,coalesce(status,-3) from mail where attempts>0 or created_at<now()-interval '5 minutes'
  )
  select jsonb_build_object(
   'total',count(*),'confirmed',count(*) filter(where confirmed),
   'public',count(*) filter(where visibility='Public'),'private',count(*) filter(where visibility='Private'),
   'recent',(select jsonb_agg(x) from (select * from accounts order by created_at desc limit 25) x),
   'days',(select jsonb_agg(jsonb_build_object('day',today-i,'n',coalesce(d.n,0)) order by i desc)
    from generate_series(0,13) i left join days d on d.day=today-i),
   'queued',(select count(*) from mail),
   'checks',(select jsonb_agg(x) from (select distinct on(service) service,at_time,code from cv_private.checks order by service,at_time desc) x),
   'jobs',(select jsonb_agg(x) from (select j.jobname,j.active,max(r.end_time) as last_ok from jobs j left join cron.job_run_details r on r.jobid=j.jobid and r.status='succeeded' and r.end_time>now()-interval '1 day' group by j.jobname,j.active) x),
   'issues',(select jsonb_agg(x) from (select * from issues order by at_time desc limit 20) x)
  ) from accounts
 );
end;
$$;
