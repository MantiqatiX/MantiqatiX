-- MNTY geographic advertisement targeting + nearest fallback
create table if not exists public.platform_geo_areas (
  id uuid primary key default gen_random_uuid(),
  country_code varchar(2) not null,
  level varchar(20) not null check (level in ('COUNTRY','GOVERNORATE','CENTER')),
  code varchar(64) not null,
  parent_id uuid references public.platform_geo_areas(id) on delete restrict,
  name_ar varchar(160) not null,
  name_en varchar(160),
  latitude double precision,
  longitude double precision,
  status varchar(20) not null default 'ACTIVE' check (status in ('ACTIVE','INACTIVE')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(country_code, level, code)
);

create table if not exists public.advertisement_target_locations (
  id uuid primary key default gen_random_uuid(),
  advertisement_id varchar not null references public.advertisements(id) on delete cascade,
  geo_area_id uuid not null references public.platform_geo_areas(id) on delete restrict,
  created_at timestamptz not null default now(),
  unique(advertisement_id, geo_area_id)
);

alter table public.platform_geo_areas enable row level security;
alter table public.platform_geo_areas force row level security;
alter table public.advertisement_target_locations enable row level security;
alter table public.advertisement_target_locations force row level security;

revoke all on public.platform_geo_areas from anon, authenticated;
revoke all on public.advertisement_target_locations from anon, authenticated;
grant all on public.platform_geo_areas to service_role;
grant all on public.advertisement_target_locations to service_role;

create index if not exists idx_geo_areas_parent on public.platform_geo_areas(parent_id);
create index if not exists idx_geo_areas_lookup on public.platform_geo_areas(country_code, level, code, status);
create index if not exists idx_geo_areas_coords on public.platform_geo_areas(latitude, longitude);
create index if not exists idx_ad_target_geo on public.advertisement_target_locations(geo_area_id);
create index if not exists idx_ad_target_ad on public.advertisement_target_locations(advertisement_id);

insert into public.platform_geo_areas(country_code,level,code,name_ar,name_en,latitude,longitude)
values ('EG','COUNTRY','EG','مصر','Egypt',26.8206,30.8025)
on conflict (country_code,level,code) do nothing;

create or replace function public.get_mnty_targeted_advertisements(
  p_country_code varchar default 'EG',
  p_governorate_code varchar default null,
  p_center_code varchar default null,
  p_lat double precision default null,
  p_lon double precision default null,
  p_ad_space_id varchar default null,
  p_limit integer default 10
)
returns table(
  advertisement_id varchar,
  title varchar,
  creative_url text,
  target_url text,
  ad_space_id varchar,
  match_level varchar,
  distance_km double precision
)
language sql
security definer
set search_path = public
as $$
with active_ads as (
  select a.id, a.title, a.creative_url, a.target_url, a.ad_space_id
  from public.advertisements a
  where a.status = 'ACTIVE'
    and a.approval_status = 'APPROVED'
    and (a.start_at is null or a.start_at <= now())
    and (a.end_at is null or a.end_at >= now())
    and (p_ad_space_id is null or a.ad_space_id = p_ad_space_id)
),
targeted as (
  select
    a.id,
    a.title,
    a.creative_url,
    a.target_url,
    a.ad_space_id,
    g.level,
    g.latitude,
    g.longitude
  from active_ads a
  join public.advertisement_target_locations t on t.advertisement_id = a.id
  join public.platform_geo_areas g on g.id = t.geo_area_id and g.status='ACTIVE'
  where g.country_code = coalesce(p_country_code,'EG')
),
scored as (
  select
    t.*,
    case
      when t.level='CENTER' and p_center_code is not null and exists (
        select 1 from public.platform_geo_areas x
        where x.id in (select geo_area_id from public.advertisement_target_locations where advertisement_id=t.id)
          and x.level='CENTER' and x.code=p_center_code
      ) then 1
      when t.level='GOVERNORATE' and p_governorate_code is not null and exists (
        select 1 from public.platform_geo_areas x
        where x.id in (select geo_area_id from public.advertisement_target_locations where advertisement_id=t.id)
          and x.level='GOVERNORATE' and x.code=p_governorate_code
      ) then 2
      when t.level='COUNTRY' then 3
      when p_lat is not null and p_lon is not null and t.latitude is not null and t.longitude is not null then 4
      else 5
    end as match_rank
  from targeted t
),
dist as (
  select s.*,
    case
      when p_lat is null or p_lon is null or s.latitude is null or s.longitude is null then null
      else 6371.0088 * 2 * asin(
        sqrt(
          power(sin(radians(s.latitude-p_lat)/2),2) +
          cos(radians(p_lat))*cos(radians(s.latitude))*power(sin(radians(s.longitude-p_lon)/2),2)
        )
      )
    end as km
  from scored s
)
select
  id as advertisement_id,
  title,
  creative_url,
  target_url,
  ad_space_id,
  case match_rank when 1 then 'CENTER' when 2 then 'GOVERNORATE' when 3 then 'COUNTRY' else 'NEAREST' end as match_level,
  km as distance_km
from dist
order by match_rank asc, km nulls last, advertisement_id
limit greatest(1, least(coalesce(p_limit,10),50));
$$;

revoke all on function public.get_mnty_targeted_advertisements(varchar,varchar,varchar,double precision,double precision,varchar,integer) from public, anon, authenticated;
grant execute on function public.get_mnty_targeted_advertisements(varchar,varchar,varchar,double precision,double precision,varchar,integer) to anon, authenticated;
