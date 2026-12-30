-- One private working copy per authenticated account. No public read policy.
create table public.cv_drafts (
  owner_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  document jsonb not null default '{}'::jsonb,
  revision bigint not null default 1,
  updated_at timestamptz not null default now(),
  constraint draft_shape check (
    jsonb_typeof(document) = 'object'
    and octet_length(document::text) <= 1048576
    and jsonb_array_length(document -> 'jobs') <= 3
    and jsonb_array_length(document -> 'projects') <= 2
    and jsonb_array_length(document -> 'education') <= 3
    and char_length(document ->> 'bio') <= 500
  )
);

create table public.cv_handles (
  owner_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  handle text not null unique,
  constraint valid_handle check (
    handle ~ '^[a-z0-9]([a-z0-9_-]{0,30}[a-z0-9])?$'
    and handle <> all(string_to_array('admin api agents agent auth account accounts billing blog contact dashboard discover directory edit editor help home index join login logout me new onboarding preview privacy profile profiles publish register robots search settings signin signup sitemap static support terms users www',' '))
  )
);

alter table public.cv_drafts enable row level security;
alter table public.cv_handles enable row level security;
revoke all on public.cv_drafts, public.cv_handles from public, anon, authenticated;
grant select, delete on public.cv_drafts, public.cv_handles to authenticated;
grant insert (document), update (document) on public.cv_drafts to authenticated;
grant insert (handle), update (handle) on public.cv_handles to authenticated;

create policy own_draft on public.cv_drafts for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy own_handle on public.cv_handles for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

create function public.bump_cv_revision() returns trigger language plpgsql
set search_path = '' as $$
begin
  new.revision := old.revision + 1;
  new.updated_at := now();
  return new;
end;
$$;
revoke all on function public.bump_cv_revision() from public, anon, authenticated;
create trigger cv_revision before update on public.cv_drafts
  for each row execute function public.bump_cv_revision();
