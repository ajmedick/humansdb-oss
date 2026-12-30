alter table public.cv_handles add constraint reserve_mcp_route check (lower(handle) <> 'mcp');
