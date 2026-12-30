-- Serialize the backfill with public writes. Delivery keeps its existing retry key.
lock table public.cv_profiles in share row exclusive mode;
create table cv_mail.published_accounts (
 owner_id uuid primary key references auth.users(id) on delete cascade
);
alter table cv_mail.published_accounts enable row level security;
revoke all on cv_mail.published_accounts from public,anon,authenticated;

-- A retained snapshot behind a private header was also previously published.
insert into cv_mail.published_accounts(owner_id)
 select h.owner_id from public.cv_handles h join public.cv_profiles p using(handle)
 union select owner_id from cv_mail.receipts;

create or replace function cv_mail.enqueue() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is not null then
  with first_publication as (
   insert into cv_mail.published_accounts(owner_id)
    select h.owner_id from public.cv_handles h
    where h.handle=new.handle and h.owner_id=auth.uid()
     and not exists(select from public.cv_headers where handle=new.handle)
   on conflict(owner_id) do nothing
   returning owner_id
  )
  insert into cv_mail.receipts(owner_id,handle)
   select owner_id,new.handle from first_publication where cv_mail.mail_ready();
 end if;
 return new;
end;
$$;
revoke all on function cv_mail.enqueue() from public,anon,authenticated;
