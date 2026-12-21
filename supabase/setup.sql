-- =====================================================================
-- Kidzy Nutri Bites: database setup for Supabase
-- Run this once in Supabase → SQL Editor → New query → Run.
-- It is safe to run again: it only creates what is missing.
--
-- Security model
--   * The public website uses the PUBLISHABLE key. Anyone can see that key,
--     so every table has Row Level Security (RLS) switched on.
--   * Visitors can only READ shop content (settings, products, reviews).
--   * Visitors cannot read, change or delete orders, visit logs or events.
--     They can only call place_order(), log_view() and log_event(), which
--     check every value (place_order also recomputes prices on the server).
--   * Only users listed in public.admins can edit content, upload photos,
--     see orders or see analytics.
-- =====================================================================

-- ---------- admins ----------
create table if not exists public.admins (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;
drop policy if exists "admin reads own row" on public.admins;
create policy "admin reads own row" on public.admins
  for select to authenticated using (user_id = (select auth.uid()));
revoke all on public.admins from anon;
revoke insert, update, delete on public.admins from authenticated;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.admins where user_id = (select auth.uid())) $$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

-- ---------- shop settings (one row) ----------
create table if not exists public.settings (
  id            int primary key default 1 check (id = 1),
  whatsapp      text not null default '' check (whatsapp ~ '^[0-9]{10,15}$' or whatsapp = ''),
  ordering_open boolean not null default true,
  notice        text not null default '' check (char_length(notice) <= 160),
  hero_image    text check (char_length(hero_image) <= 300),
  story_image   text check (char_length(story_image) <= 300),
  story_image2  text check (char_length(story_image2) <= 300),
  why_image     text check (char_length(why_image) <= 300),
  laddus_show   boolean not null default true,
  laddus_title  text not null default '' check (char_length(laddus_title) <= 80),
  laddus_text   text not null default '' check (char_length(laddus_text) <= 400),
  laddus_image  text check (char_length(laddus_image) <= 300),
  reset_contact text not null default 'Thikaana, your website team' check (char_length(reset_contact) <= 80),
  email         text not null default '' check (email = '' or (char_length(email) <= 100 and email ~* '^[^@[:space:]<>"]+@[^@[:space:]<>"]+\.[a-z]{2,}$')),
  updated_at    timestamptz not null default now()
);

-- older copies of this table: add the email column if it is missing
alter table public.settings add column if not exists email text not null default ''
  check (email = '' or (char_length(email) <= 100 and email ~* '^[^@[:space:]<>"]+@[^@[:space:]<>"]+\.[a-z]{2,}$'));

-- ---------- products ----------
create table if not exists public.products (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 1 and 80),
  tagline     text not null default '' check (char_length(tagline) <= 120),
  price       int  not null check (price between 1 and 100000),
  weight      text not null default '250 g · 750 ml jar' check (char_length(weight) <= 40),
  image       text check (char_length(image) <= 300),
  ingredients text[] not null default '{}' check (cardinality(ingredients) <= 16),
  categories  text[] not null default '{}' check (categories <@ array['millet','oats','choco','classic']),
  available   boolean not null default true,
  sort_order  int not null default 0,
  created_at  timestamptz not null default now()
);

-- ---------- parent reviews ----------
create table if not exists public.testimonials (
  id         uuid primary key default gen_random_uuid(),
  quote      text not null check (char_length(quote) between 1 and 500),
  from_label text not null default '' check (char_length(from_label) <= 60),
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

-- ---------- orders ----------
create table if not exists public.orders (
  id            bigint generated always as identity primary key,
  ref           text not null default '' check (char_length(ref) <= 12),
  created_at    timestamptz not null default now(),
  items         jsonb not null,
  item_count    int not null,
  total         int not null,
  customer_name text not null default '' check (char_length(customer_name) <= 60),
  area          text not null default '' check (char_length(area) <= 60),
  status        text not null default 'new' check (status in ('new','confirmed','delivered','cancelled')),
  notes         text not null default '' check (char_length(notes) <= 500),
  source        text not null default '' check (char_length(source) <= 60),
  country       text not null default '' check (country ~ '^([A-Z]{2})?$'),
  region        text not null default '' check (char_length(region) <= 60),
  city          text not null default '' check (char_length(city) <= 60)
);
create index if not exists orders_created_idx on public.orders (created_at desc);

-- ---------- page views (no IP addresses or personal data) ----------
create table if not exists public.page_views (
  id         bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  path       text not null default '/' check (char_length(path) <= 100),
  ref        text not null default '' check (char_length(ref) <= 60),
  device     text not null default 'other' check (device in ('mobile','tablet','desktop','other')),
  visitor    text not null default '' check (char_length(visitor) <= 40),
  country       text not null default '' check (country ~ '^([A-Z]{2})?$'),
  region        text not null default '' check (char_length(region) <= 60),
  city          text not null default '' check (char_length(city) <= 60)
);
create index if not exists page_views_created_idx on public.page_views (created_at desc);

-- Approximate visitor location (from the visitor's internet address, looked up in
-- their browser). Only country, state and city are kept; the address itself never is.
-- These lines add the columns to tables created by an older version of this file.
alter table public.page_views add column if not exists country text not null default '' check (country ~ '^([A-Z]{2})?$');
alter table public.page_views add column if not exists region  text not null default '' check (char_length(region) <= 60);
alter table public.page_views add column if not exists city    text not null default '' check (char_length(city) <= 60);
alter table public.orders     add column if not exists country text not null default '' check (country ~ '^([A-Z]{2})?$');
alter table public.orders     add column if not exists region  text not null default '' check (char_length(region) <= 60);
alter table public.orders     add column if not exists city    text not null default '' check (char_length(city) <= 60);

-- cleans a place name: letters, spaces, dots, hyphens and apostrophes only
create or replace function public.clean_place(p text)
returns text language sql immutable set search_path = ''
as $$ select left(btrim(regexp_replace(regexp_replace(coalesce(p, ''), '[^A-Za-z .''-]', '', 'g'), '\s+', ' ', 'g')), 60) $$;
revoke all on function public.clean_place(text) from public;

-- ---------- Row Level Security ----------
alter table public.settings     enable row level security;
alter table public.products     enable row level security;
alter table public.testimonials enable row level security;
alter table public.orders       enable row level security;
alter table public.page_views   enable row level security;

-- Shop content: everyone reads, only admins write.
drop policy if exists "public reads settings" on public.settings;
create policy "public reads settings" on public.settings for select to anon, authenticated using (true);
drop policy if exists "admin updates settings" on public.settings;
create policy "admin updates settings" on public.settings for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

drop policy if exists "public reads products" on public.products;
create policy "public reads products" on public.products for select to anon, authenticated using (true);
drop policy if exists "admin writes products" on public.products;
create policy "admin writes products" on public.products for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

drop policy if exists "public reads reviews" on public.testimonials;
create policy "public reads reviews" on public.testimonials for select to anon, authenticated using (true);
drop policy if exists "admin writes reviews" on public.testimonials;
create policy "admin writes reviews" on public.testimonials for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- Orders and visits: admins only. Visitors go through the functions below.
drop policy if exists "admin reads orders" on public.orders;
create policy "admin reads orders" on public.orders for select to authenticated using ((select public.is_admin()));
drop policy if exists "admin updates orders" on public.orders;
create policy "admin updates orders" on public.orders for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
drop policy if exists "admin deletes orders" on public.orders;
create policy "admin deletes orders" on public.orders for delete to authenticated using ((select public.is_admin()));

drop policy if exists "admin reads views" on public.page_views;
create policy "admin reads views" on public.page_views for select to authenticated using ((select public.is_admin()));

-- Belt and braces: take away table rights the public key never needs.
revoke insert, update, delete, truncate on public.settings, public.products, public.testimonials from anon;
revoke all on public.orders, public.page_views from anon;
revoke insert, truncate on public.orders, public.page_views from authenticated;
revoke update, delete on public.page_views from authenticated;
revoke insert, delete, truncate on public.settings from authenticated;

-- Admins can only change an order's status and notes, nothing else.
revoke update on public.orders from authenticated;
grant update (status, notes) on public.orders to authenticated;

-- ---------- place_order(): the only way a visitor can create an order ----------
drop function if exists public.place_order(jsonb, text, text, text, text);
create or replace function public.place_order(p_items jsonb, p_name text default '', p_area text default '', p_ref text default '', p_source text default '',
  p_country text default '', p_region text default '', p_city text default '')
returns text language plpgsql security definer set search_path = ''
as $$
declare
  v_open   boolean;
  v_lines  jsonb := '[]'::jsonb;
  v_total  int := 0;
  v_count  int := 0;
  v_item   jsonb;
  v_qty    int;
  v_prod   record;
  v_ref    text;
begin
  select ordering_open into v_open from public.settings where id = 1;
  if not coalesce(v_open, false) then raise exception 'ordering_closed'; end if;

  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 20 then
    raise exception 'bad_items';
  end if;

  -- simple flood guard
  if (select count(*) from public.orders where created_at > now() - interval '10 minutes') >= 60 then
    raise exception 'busy';
  end if;

  for v_item in select * from jsonb_array_elements(p_items) loop
    if jsonb_typeof(v_item->'qty') <> 'number' or (v_item->>'id') !~ '^[0-9a-f-]{36}$' then
      raise exception 'bad_items';
    end if;
    v_qty := (v_item->>'qty')::int;
    if v_qty not between 1 and 20 then raise exception 'bad_items'; end if;
    select id, name, price into v_prod from public.products where id = (v_item->>'id')::uuid and available;
    if not found then raise exception 'unavailable'; end if;
    v_lines := v_lines || jsonb_build_object('id', v_prod.id, 'name', v_prod.name, 'price', v_prod.price, 'qty', v_qty);
    v_total := v_total + v_prod.price * v_qty;
    v_count := v_count + v_qty;
  end loop;

  v_ref := upper(left(regexp_replace(coalesce(p_ref, ''), '[^A-Za-z0-9-]', '', 'g'), 12));

  insert into public.orders (ref, items, item_count, total, customer_name, area, source, country, region, city)
  values (
    v_ref, v_lines, v_count, v_total,
    left(btrim(regexp_replace(coalesce(p_name, ''), '[[:cntrl:]<>]', ' ', 'g')), 60),
    left(btrim(regexp_replace(coalesce(p_area, ''), '[[:cntrl:]<>]', ' ', 'g')), 60),
    left(regexp_replace(coalesce(p_source, ''), '[^a-z0-9.-]', '', 'g'), 60),
    case when upper(coalesce(p_country, '')) ~ '^[A-Z]{2}$' then upper(p_country) else '' end,
    case when upper(coalesce(p_country, '')) = 'IN' then public.clean_place(p_region) else '' end,
    case when upper(coalesce(p_country, '')) = 'IN' then public.clean_place(p_city) else '' end
  );
  return v_ref;
end $$;
revoke all on function public.place_order(jsonb, text, text, text, text, text, text, text) from public;
grant execute on function public.place_order(jsonb, text, text, text, text, text, text, text) to anon, authenticated;

-- ---------- log_view(): records one page visit ----------
drop function if exists public.log_view(text, text, text, text);
create or replace function public.log_view(p_path text default '/', p_ref text default '', p_device text default 'other', p_visitor text default '',
  p_country text default '', p_region text default '', p_city text default '')
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if (select count(*) from public.page_views where created_at > now() - interval '1 minute') >= 300 then
    return; -- flood guard
  end if;
  insert into public.page_views (path, ref, device, visitor, country, region, city) values (
    left(regexp_replace(coalesce(p_path, '/'), '[^A-Za-z0-9/_.#-]', '', 'g'), 100),
    left(regexp_replace(lower(coalesce(p_ref, '')), '[^a-z0-9.-]', '', 'g'), 60),
    case when p_device in ('mobile','tablet','desktop') then p_device else 'other' end,
    left(regexp_replace(coalesce(p_visitor, ''), '[^A-Za-z0-9]', '', 'g'), 40),
    case when upper(coalesce(p_country, '')) ~ '^[A-Z]{2}$' then upper(p_country) else '' end,
    case when upper(coalesce(p_country, '')) = 'IN' then public.clean_place(p_region) else '' end,
    case when upper(coalesce(p_country, '')) = 'IN' then public.clean_place(p_city) else '' end
  );
end $$;
revoke all on function public.log_view(text, text, text, text, text, text, text) from public;
grant execute on function public.log_view(text, text, text, text, text, text, text) to anon, authenticated;

-- ---------- shopping events (no personal data) ----------
-- add = cookie added to jar, jar_open = jar opened, send = order sent to WhatsApp,
-- whatsapp = header / laddu WhatsApp button tapped
create table if not exists public.events (
  id         bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  kind       text not null check (kind in ('add','jar_open','send','whatsapp')),
  product_id uuid,
  visitor    text not null default '' check (char_length(visitor) <= 40),
  ref        text not null default '' check (char_length(ref) <= 60)
);
create index if not exists events_created_idx on public.events (created_at desc);
alter table public.events enable row level security;
drop policy if exists "admin reads events" on public.events;
create policy "admin reads events" on public.events for select to authenticated using ((select public.is_admin()));
revoke all on public.events from anon;
revoke insert, update, delete, truncate on public.events from authenticated;

create or replace function public.log_event(p_kind text, p_product text default null, p_visitor text default '', p_ref text default '')
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if p_kind not in ('add','jar_open','send','whatsapp') then return; end if;
  if (select count(*) from public.events where created_at > now() - interval '1 minute') >= 600 then return; end if;
  insert into public.events (kind, product_id, visitor, ref) values (
    p_kind,
    case when p_product ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then p_product::uuid end,
    left(regexp_replace(coalesce(p_visitor, ''), '[^A-Za-z0-9]', '', 'g'), 40),
    left(regexp_replace(lower(coalesce(p_ref, '')), '[^a-z0-9.-]', '', 'g'), 60)
  );
end $$;
revoke all on function public.log_event(text, text, text, text) from public;
grant execute on function public.log_event(text, text, text, text) to anon, authenticated;

-- ---------- view_stats(): traffic numbers for the admin (admins only) ----------
create or replace function public.view_stats(p_days int default 30)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare v_since timestamptz; v_prev timestamptz; v jsonb;
begin
  if not public.is_admin() then raise exception 'not_allowed'; end if;
  v_since := now() - make_interval(days => greatest(1, least(p_days, 366)));
  v_prev  := v_since - make_interval(days => greatest(1, least(p_days, 366)));
  select jsonb_build_object(
    'views',         (select count(*) from public.page_views where created_at >= v_since),
    'visitors',      (select count(distinct nullif(visitor, '')) from public.page_views where created_at >= v_since),
    'prev_views',    (select count(*) from public.page_views where created_at >= v_prev and created_at < v_since),
    'prev_visitors', (select count(distinct nullif(visitor, '')) from public.page_views where created_at >= v_prev and created_at < v_since),
    'returning',     (select count(distinct visitor) from public.page_views p where created_at >= v_since and visitor <> ''
                        and exists (select 1 from public.page_views q where q.visitor = p.visitor and q.created_at < v_since)),
    'by_day',   coalesce((select jsonb_agg(jsonb_build_object('d', d, 'n', n, 'v', vw) order by d) from (
                  select (created_at at time zone 'Asia/Kolkata')::date as d,
                         count(distinct coalesce(nullif(visitor, ''), id::text)) as n, count(*) as vw
                  from public.page_views where created_at >= v_since group by 1) x), '[]'::jsonb),
    'by_hour',  coalesce((select jsonb_agg(jsonb_build_object('h', h, 'n', n) order by h) from (
                  select extract(hour from created_at at time zone 'Asia/Kolkata')::int as h, count(*) as n
                  from public.page_views where created_at >= v_since group by 1) x), '[]'::jsonb),
    'by_ref',   coalesce((select jsonb_agg(jsonb_build_object('k', k, 'n', n) order by n desc) from (
                  select coalesce(nullif(ref, ''), 'direct') as k, count(*) as n
                  from public.page_views where created_at >= v_since group by 1 order by 2 desc limit 10) x), '[]'::jsonb),
    'by_device',coalesce((select jsonb_agg(jsonb_build_object('k', device, 'n', n) order by n desc) from (
                  select device, count(*) as n from public.page_views where created_at >= v_since group by 1) x), '[]'::jsonb),
    'funnel',   jsonb_build_object(
                  'added',  (select count(distinct visitor) from public.events where created_at >= v_since and kind = 'add' and visitor <> ''),
                  'opened', (select count(distinct visitor) from public.events where created_at >= v_since and kind = 'jar_open' and visitor <> ''),
                  'sent',   (select count(distinct visitor) from public.events where created_at >= v_since and kind = 'send' and visitor <> ''),
                  'whatsapp', (select count(*) from public.events where created_at >= v_since and kind = 'whatsapp')),
    'by_state', coalesce((select jsonb_agg(jsonb_build_object('k', region, 'n', n) order by n desc) from (
                  select region, count(distinct coalesce(nullif(visitor, ''), id::text)) as n from public.page_views
                  where created_at >= v_since and country = 'IN' and region <> '' group by 1 order by 2 desc limit 40) x), '[]'::jsonb),
    'by_city',  coalesce((select jsonb_agg(jsonb_build_object('s', region, 'k', city, 'n', n) order by n desc) from (
                  select region, city, count(distinct coalesce(nullif(visitor, ''), id::text)) as n from public.page_views
                  where created_at >= v_since and country = 'IN' and region <> '' and city <> '' group by 1, 2 order by 3 desc limit 200) x), '[]'::jsonb),
    'india',    (select count(distinct coalesce(nullif(visitor, ''), id::text)) from public.page_views where created_at >= v_since and country = 'IN'),
    'outside',  (select count(distinct coalesce(nullif(visitor, ''), id::text)) from public.page_views where created_at >= v_since and country not in ('', 'IN')),
    'unknown',  (select count(distinct coalesce(nullif(visitor, ''), id::text)) from public.page_views where created_at >= v_since and (country = '' or (country = 'IN' and region = ''))),
    'top_added',coalesce((select jsonb_agg(jsonb_build_object('k', name, 'n', n) order by n desc) from (
                  select p.name, count(*) as n from public.events e join public.products p on p.id = e.product_id
                  where e.created_at >= v_since and e.kind = 'add' group by 1 order by 2 desc limit 8) x), '[]'::jsonb)
  ) into v;
  return v;
end $$;
revoke all on function public.view_stats(int) from public;
grant execute on function public.view_stats(int) to authenticated;

-- ---------- photo storage ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', true, 2097152, array['image/webp','image/jpeg','image/png'])
on conflict (id) do nothing;

drop policy if exists "admin uploads photos" on storage.objects;
create policy "admin uploads photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (select public.is_admin()));
drop policy if exists "admin updates photos" on storage.objects;
create policy "admin updates photos" on storage.objects for update to authenticated
  using (bucket_id = 'photos' and (select public.is_admin()));
drop policy if exists "admin deletes photos" on storage.objects;
create policy "admin deletes photos" on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and (select public.is_admin()));

-- ---------- starting content (only added if the tables are empty) ----------
insert into public.settings (id, whatsapp, ordering_open, notice, hero_image, story_image, story_image2, why_image,
  laddus_show, laddus_title, laddus_text, laddus_image)
values (1, '919555611935', true, '', 'images/twins.webp', 'images/plate.webp', 'images/laddu.webp', 'images/momkid.webp',
  true, 'Laddus, nature''s powerball.', 'Dry fruits, seeds, dates and desi ghee rolled by hand. Ask us what''s fresh this week.', 'images/laddu.webp')
on conflict (id) do nothing;
update public.settings set email = 'kidzynutribites@gmail.com' where id = 1 and email = '';

insert into public.products (name, tagline, price, image, ingredients, categories, sort_order)
select * from (values
  ('Oats Dryfruits Cookies', 'Wholesome goodness in every bite', 270, 'images/oats-dryfruits.webp', array['Oats','Milk','Almonds','Cashews','Jaggery','Ghee'], array['oats'], 1),
  ('Ragi Cookies', 'Made with pure ghee', 270, 'images/ragi.webp', array['Ragi','Wheat / oats','Milk','Almond','Cashews','Cocoa powder','Jaggery','Ghee'], array['millet','choco'], 2),
  ('Oats Cashew Cookies', 'Crunchy by nature, healthy by choice', 270, 'images/oats-cashew.webp', array['Oats','Cashews','Milk','Gram flour','Jaggery','Ghee'], array['oats'], 3),
  ('Jowar Dryfruits Cookies', 'Artisan baked', 270, 'images/jowar.webp', array['Jowar','Suji','Milk','Almond','Pista','Cardamom','Jaggery','Ghee'], array['millet'], 4),
  ('Sooji Aata Cookies', 'All natural', 270, 'images/sooji.webp', array['Wheat','Suji','Milk','Sesame seeds','Jaggery','Ghee'], array['classic'], 5),
  ('Rajgira Coconut Dryfruits Cookies', 'Amaranth goodness with coconut', 290, 'images/rajgira.webp', array['Rajgira','Coconut','Cashews','Almond','Milk','Jaggery','Ghee'], array['millet'], 6),
  ('Oats Coconut Dryfruits Cookies', 'Golden, crisp and nutty', 270, 'images/oats-coconut.webp', array['Oats','Coconut','Almonds','Cashews','Seeds','Jaggery','Ghee'], array['oats'], 7),
  ('Oats Choco Chip Cookies', 'The one kids ask for first', 290, 'images/choco.webp', array['Oats','Choco chips','Milk','Gram flour','Jaggery','Ghee'], array['oats','choco'], 8)
) v(name, tagline, price, image, ingredients, categories, sort_order)
where not exists (select 1 from public.products);

insert into public.testimonials (quote, from_label, sort_order)
select * from (values
  ('Parcel received ho gya. Packaging bhut achi hai. Taste bhut bhut acha h.', 'A parent, on Instagram', 1),
  ('Maine abhi taste ki aur baby ne bhi. Boht hi jyada tasty cookies hain aur totally fresh. Thanks a lot ❤️ My baby is asking for cookie again and again.', 'A mom, on Instagram', 2),
  ('I receive my parcel, I test sample cookies, it was amazing 👌 Thank you.', 'A customer, on Instagram', 3),
  ('Cookies bhut tasty h. Mne ragi cookies order kiye hai… and that was superb. Bhut jyda soft hai and healthy b.', 'A mom, on WhatsApp', 4),
  ('Raagi cookies are one of the healthiest and tasty biscuits I have ever taken. Not only me, all my family members are in love with your product. Even my 2 year old niece liked it so much that he didn''t ask about the cookies he used to eat. Great product.', 'A customer, on WhatsApp', 5)
) v(quote, from_label, sort_order)
where not exists (select 1 from public.testimonials);
