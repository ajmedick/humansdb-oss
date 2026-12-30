-- Fresh-instance regression test. Do not run against production.
begin;
do $$
begin
 assert not exists(select from cv_private.admins), 'Fresh install must not seed an admin';
 assert not exists(select from cv_mail.settings), 'Fresh install must not seed mail settings';
 assert not cv_mail.mail_ready(), 'Mail must default to disabled';
 assert not exists(select from cron.job where jobname like 'humansdb-%'), 'No automatic cron jobs';
 assert not has_table_privilege('authenticated','cv_mail.settings','select');
 assert not has_table_privilege('anon','cv_mail.settings','insert');
 assert cv_mail.deliver()=0;
 assert cv_mail.deliver_deletions()=0;
 assert cv_mail.deliver_signups()=0;
 perform cv_private.check_services();
 assert not exists(select from cv_private.checks);
end $$;
rollback;
