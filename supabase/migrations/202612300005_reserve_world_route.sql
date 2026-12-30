alter table public.cv_handles add constraint reserve_world_route check (lower(handle) <> 'world');
