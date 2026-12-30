create function public.search_cvs(filters jsonb, after_handle text, page_size integer)
returns table(handle text, person text, role text, location text, country text, time_zone text,
 skills text[], job_type text, work_setting text, wants text)
language sql stable security invoker set search_path='' as $$
 with candidates as (
  select p.handle as slug,p.profile as d,
    array(select trim(token) from regexp_split_to_table(p.profile->>'skills', E'[,;•|\n]') token where trim(token)<>'') tags
  from public.cv_profiles p
  where p.handle > after_handle and not exists(select from public.cv_headers h where h.handle=p.handle)
 )
 select slug,d->>'person',d->>'role',d->>'location',d->>'country',d->>'time_zone',
   tags,d->>'type',d->>'setting',d->>'next'
 from candidates
 where not exists (
   select from jsonb_each_text(filters) f
   where f.key in ('role','location','country','time_zone','type','setting','next')
    and strpos(lower(coalesce(d->>f.key,'')),lower(f.value))=0
 )
 and not exists (
  select from jsonb_array_elements_text(filters->'skills') requested
  where not exists (select from unnest(tags) skill where lower(skill)=lower(requested))
 )
 and not exists (
  select from jsonb_array_elements_text(filters->'terms') term
  where strpos(lower(concat_ws(' ',slug,d->>'person',d->>'role',d->>'location',d->>'country',d->>'bio',
    d->>'skills',d->>'type',d->>'setting',d->>'next',
    (select string_agg(concat_ws(' ',item->>'company',item->>'title',item->>'result',item->>'dates',
      item->>'name',item->>'description',item->>'school',item->>'study'),' ')
     from jsonb_array_elements(coalesce(d->'jobs','[]')||coalesce(d->'projects','[]')||coalesce(d->'education','[]')) item)
  )),lower(term))=0
 )
 order by slug limit greatest(1,least(page_size,51))
$$;
revoke all on function public.search_cvs(jsonb,text,integer) from public, authenticated;
grant execute on function public.search_cvs(jsonb,text,integer) to anon;
