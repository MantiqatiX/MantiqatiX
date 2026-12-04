-- RC207: official global MNTY cover advertisements
create table if not exists public.platform_global_advertisements (
  id uuid primary key default gen_random_uuid(),
  title varchar(180) not null,
  creative_url text not null,
  target_url text,
  ad_space_id varchar not null default 'HOME_SPONSORED',
  status varchar(30) not null default 'ACTIVE' check (status in ('ACTIVE','INACTIVE')),
  approval_status varchar(30) not null default 'APPROVED' check (approval_status in ('PENDING','APPROVED','REJECTED')),
  start_at timestamptz,
  end_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.platform_global_advertisements enable row level security;
alter table public.platform_global_advertisements force row level security;
revoke all on public.platform_global_advertisements from anon, authenticated;
grant all on public.platform_global_advertisements to service_role;
create index if not exists idx_global_ads_active_space on public.platform_global_advertisements(status,approval_status,ad_space_id,start_at,end_at);

create or replace function public.get_mnty_targeted_advertisements(
  p_country_code varchar default 'EG',
  p_governorate_code varchar default null,
  p_center_code varchar default null,
  p_lat double precision default null,
  p_lon double precision default null,
  p_ad_space_id varchar default null,
  p_limit integer default 10
)
returns table(advertisement_id varchar,title varchar,creative_url text,target_url text,ad_space_id varchar,match_level varchar,distance_km double precision)
language sql security definer set search_path=public
as $$
with active_ads as (
 select a.id,a.title,a.creative_url,a.target_url,a.ad_space_id
 from public.advertisements a
 where a.status='ACTIVE' and a.approval_status='APPROVED'
 and (a.start_at is null or a.start_at<=now()) and (a.end_at is null or a.end_at>=now())
 and (p_ad_space_id is null or a.ad_space_id=p_ad_space_id)
), raw as (
 select a.id,a.title,a.creative_url,a.target_url,a.ad_space_id,g.level,g.code,g.latitude,g.longitude,
 case
  when g.level='CENTER' and p_center_code is not null and g.code=p_center_code then 1
  when g.level='GOVERNORATE' and p_governorate_code is not null and g.code=p_governorate_code then 2
  when g.level='COUNTRY' and g.code=coalesce(p_country_code,'EG') then 3
  when p_lat is not null and p_lon is not null and g.latitude is not null and g.longitude is not null then 4
  else 5 end as match_rank
 from active_ads a join public.advertisement_target_locations t on t.advertisement_id=a.id
 join public.platform_geo_areas g on g.id=t.geo_area_id
 where g.status='ACTIVE' and g.country_code=coalesce(p_country_code,'EG')
), dist as (
 select r.*,case when p_lat is null or p_lon is null or r.latitude is null or r.longitude is null then null
 else 6371.0088*2*asin(sqrt(power(sin(radians(r.latitude-p_lat)/2),2)+cos(radians(p_lat))*cos(radians(r.latitude))*power(sin(radians(r.longitude-p_lon)/2),2))) end as km from raw r
), global_ads as (
 select ('GLOBAL-'||g.id::text)::varchar id,g.title,g.creative_url,g.target_url,g.ad_space_id,'COUNTRY'::varchar level,null::varchar code,null::double precision latitude,null::double precision longitude,6::integer match_rank,null::double precision km
 from public.platform_global_advertisements g
 where g.status='ACTIVE' and g.approval_status='APPROVED'
 and (g.start_at is null or g.start_at<=now()) and (g.end_at is null or g.end_at>=now())
 and (p_ad_space_id is null or g.ad_space_id=p_ad_space_id)
), combined as (
 select * from dist
 union all
 select * from global_ads
), best_per_ad as (
 select *,row_number() over(partition by id order by match_rank,km nulls last) rn from combined
), chosen_rank as (
 select case when exists(select 1 from best_per_ad where rn=1 and match_rank<=5) then min(match_rank) filter(where rn=1 and match_rank<=5) else 6 end rank
 from best_per_ad
)
select b.id,b.title,b.creative_url,b.target_url,b.ad_space_id,
 case b.match_rank when 1 then 'CENTER' when 2 then 'GOVERNORATE' when 3 then 'COUNTRY' when 4 then 'NEAREST' else 'GLOBAL' end,b.km
from best_per_ad b cross join chosen_rank c
where b.rn=1 and b.match_rank=c.rank
order by b.km nulls last,b.id
limit greatest(1,least(coalesce(p_limit,10),50));
$$;

revoke all on function public.get_mnty_targeted_advertisements(varchar,varchar,varchar,double precision,double precision,varchar,integer) from public,anon,authenticated;
grant execute on function public.get_mnty_targeted_advertisements(varchar,varchar,varchar,double precision,double precision,varchar,integer) to anon,authenticated;

create or replace function public.admin_create_global_ad(
  p_title varchar,
  p_creative_url text,
  p_target_url text default null,
  p_start_at timestamptz default null,
  p_end_at timestamptz default null
)
returns uuid
language plpgsql security definer set search_path=public
as $$
declare v_id uuid;
begin
 if not exists (
   select 1 from public.user_memberships m
   where m.user_id=auth.uid()
     and m.status='ACTIVE'
     and upper(m.role) in ('SUPER_ADMIN','ADMIN','OWNER')
 ) then
   raise exception 'ADMIN_REQUIRED';
 end if;
 if coalesce(trim(p_title),'')='' or coalesce(trim(p_creative_url),'')='' then
   raise exception 'TITLE_AND_CREATIVE_REQUIRED';
 end if;
 insert into public.platform_global_advertisements(title,creative_url,target_url,status,approval_status,start_at,end_at,created_by)
 values(trim(p_title),trim(p_creative_url),nullif(trim(p_target_url),''),'ACTIVE','APPROVED',p_start_at,p_end_at,auth.uid())
 returning id into v_id;
 return v_id;
end;
$$;
revoke all on function public.admin_create_global_ad(varchar,text,text,timestamptz,timestamptz) from public,anon;
grant execute on function public.admin_create_global_ad(varchar,text,text,timestamptz,timestamptz) to authenticated;

insert into public.platform_global_advertisements(title,creative_url,target_url,status,approval_status)
select 'حوّل نشاطك إلى عملاء جدد','https://islamnagy2022-eng.github.io/MantiqatiX/assets/mnty-cover-ad-1.svg','https://islamnagy2022-eng.github.io/MantiqatiX/','ACTIVE','APPROVED'
where not exists(select 1 from public.platform_global_advertisements where title='حوّل نشاطك إلى عملاء جدد');
insert into public.platform_global_advertisements(title,creative_url,target_url,status,approval_status)
select 'سجّل نشاطك على MNTY','https://islamnagy2022-eng.github.io/MantiqatiX/assets/mnty-cover-ad-2.svg','https://islamnagy2022-eng.github.io/MantiqatiX/','ACTIVE','APPROVED'
where not exists(select 1 from public.platform_global_advertisements where title='سجّل نشاطك على MNTY');
insert into public.platform_global_advertisements(title,creative_url,target_url,status,approval_status)
select 'فرصتك تبدأ هنا','https://islamnagy2022-eng.github.io/MantiqatiX/assets/mnty-cover-ad-3.svg','https://islamnagy2022-eng.github.io/MantiqatiX/','ACTIVE','APPROVED'
where not exists(select 1 from public.platform_global_advertisements where title='فرصتك تبدأ هنا');
