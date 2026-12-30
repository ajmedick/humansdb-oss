alter table public.cv_handles add constraint reserve_humans_route check (lower(handle) <> 'humans');
