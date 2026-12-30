-- Bind ownership once, never authorize requests by mutable email or handle.
create table cv_private.admins (
 user_id uuid primary key references auth.users(id) on delete cascade
);
-- No automatic admin; the database operator explicitly grants ownership after verified signup.
create table cv_private.checks (
 at_time timestamptz not null default clock_timestamp(),
 service text not null, code int not null
);
create index checks_time on cv_private.checks(at_time desc);
alter table cv_private.admins enable row level security;
alter table cv_private.checks enable row level security;
revoke all on cv_private.admins,cv_private.checks from public,anon,authenticated;

-- Keep only service names, timestamps and status codes. Never store response bodies.
create function cv_private.check_services() returns void language plpgsql
security invoker set search_path='' as $$
declare
 service_name text;
 response_code integer;
begin
 if not coalesce((select monitoring_enabled from cv_mail.settings where singleton),false) then return; end if;
 delete from cv_private.checks where at_time < now()-interval '7 days';
 foreach service_name in array array['Directory search','World','MCP'] loop
  begin
   if service_name='MCP' then
    select case when status=200 and content like '%"tools"%' then 200 when status=200 then -1 else status end
     into response_code from extensions.http(('POST',cv_mail.site_origin()||'/mcp',
     array[extensions.http_header('Accept','application/json, text/event-stream')],
     'application/json','{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}')::extensions.http_request);
   else
    select case when status<>200 then status
      when content::jsonb ? (case when service_name='World' then 'places' else 'results' end) then 200 else -1 end
     into response_code from extensions.http_get(case when service_name='World' then cv_mail.site_origin()||'/api/world' else cv_mail.site_origin()||'/api/search?limit=1' end);
   end if;
  exception when others then response_code:=0;
  end;
  insert into cv_private.checks(service,code) values(service_name,coalesce(response_code,0));
 end loop;
end;
$$;
revoke all on function cv_private.check_services() from public,anon,authenticated;
-- Scheduling is explicit opt-in; see README.md.

create function cv_private.overview() returns jsonb language plpgsql stable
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
   ('humansdb-publication-receipts','humansdb-deletion-receipts','humansdb-service-checks')
  ), mail as (
   select 'Publication email' as service,created_at,attempts,status from cv_mail.receipts
   union all select 'Deletion email',created_at,attempts,status from cv_mail.deletion_receipts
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
revoke all on function cv_private.overview() from public,anon,authenticated;
grant execute on function cv_private.overview() to authenticated;
create function public.admin_overview() returns jsonb language sql stable security invoker set search_path='' as $$
 select cv_private.overview()
$$;
revoke all on function public.admin_overview() from public,anon,authenticated;
grant execute on function public.admin_overview() to authenticated;
