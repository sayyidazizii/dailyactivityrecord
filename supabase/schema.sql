-- =====================================================================
-- Daily Activity Record — skema Supabase
-- Jalankan seluruh file ini di Supabase Dashboard > SQL Editor > New query
-- Aman dijalankan ulang (idempotent).
-- =====================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------
-- PROFILES: satu baris per user, dibuat otomatis saat sign up
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  username    text not null unique check (username ~ '^[a-z0-9_]{3,30}$'),
  full_name   text check (char_length(full_name) <= 80),
  bio         text check (char_length(bio) <= 280),
  avatar_url  text,
  is_public   boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- CATEGORIES: kategori milik masing-masing user (nama, emoji, warna bebas)
-- ---------------------------------------------------------------------
create table if not exists public.categories (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name        text not null check (char_length(btrim(name)) between 1 and 40),
  emoji       text not null default '📌' check (char_length(emoji) between 1 and 8),
  color       text not null default 'gray'
              check (color in ('gray','brown','orange','yellow','green','blue','teal','purple','pink','red')),
  position    integer not null default 0,
  created_at  timestamptz not null default now(),
  constraint categories_user_name_key unique (user_id, name)
);

create index if not exists categories_user_position_idx on public.categories (user_id, position);

-- ---------------------------------------------------------------------
-- ACTIVITIES: aktivitas harian (blok waktu di kalender)
-- ---------------------------------------------------------------------
create table if not exists public.activities (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title        text not null check (char_length(title) between 1 and 200),
  description  text check (char_length(description) <= 5000),
  category_id  uuid references public.categories (id) on delete set null,
  status       text not null default 'planned'
               check (status in ('planned','in_progress','done','skipped')),
  start_at     timestamptz not null,
  end_at       timestamptz not null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint activities_time_order check (end_at > start_at)
);

create index if not exists activities_user_start_idx on public.activities (user_id, start_at);
create index if not exists activities_user_end_idx   on public.activities (user_id, end_at);

-- Untuk database yang dibuat dengan versi lama (kolom teks `category`)
alter table public.activities
  add column if not exists category_id uuid references public.categories (id) on delete set null;
create index if not exists activities_category_idx on public.activities (category_id);

-- is_posted: hanya aktivitas yang di-posting yang boleh dilihat orang lain
-- (dan hanya bila profil pemiliknya publik). Default: privat.
alter table public.activities
  add column if not exists is_posted boolean not null default false;
create index if not exists activities_posted_feed_idx
  on public.activities (start_at desc) where is_posted;

-- ---------------------------------------------------------------------
-- ACTIVITY_PHOTOS: foto opsional (0..n) per aktivitas
-- ---------------------------------------------------------------------
create table if not exists public.activity_photos (
  id           uuid primary key default gen_random_uuid(),
  activity_id  uuid not null references public.activities (id) on delete cascade,
  user_id      uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  path         text not null unique,
  created_at   timestamptz not null default now()
);

create index if not exists activity_photos_activity_idx on public.activity_photos (activity_id);

-- ---------------------------------------------------------------------
-- ACCESS_LOGS: riwayat login & akses halaman (hanya bisa dilihat pemiliknya)
-- ---------------------------------------------------------------------
create table if not exists public.access_logs (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  event       text not null
              check (event in ('login','logout','view_feed','view_calendar','view_profile')),
  detail      text check (char_length(detail) <= 200),
  path        text check (char_length(path) <= 300),
  ip          text check (char_length(ip) <= 64),
  user_agent  text check (char_length(user_agent) <= 400),
  created_at  timestamptz not null default now()
);

create index if not exists access_logs_user_created_idx on public.access_logs (user_id, created_at desc);

-- ---------------------------------------------------------------------
-- Helper: apakah profil (berdasarkan id dalam bentuk teks) publik?
-- security definer agar bisa dipakai di policy storage tanpa rekursi RLS
-- ---------------------------------------------------------------------
create or replace function public.is_profile_public(uid text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select p.is_public from public.profiles p where p.id::text = uid), false);
$$;

-- ---------------------------------------------------------------------
-- updated_at otomatis
-- ---------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists profiles_updated_at on public.profiles;
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists activities_updated_at on public.activities;
create trigger activities_updated_at before update on public.activities
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- Kategori bawaan untuk user baru (bisa diubah/dihapus user setelahnya)
-- ---------------------------------------------------------------------
create or replace function public.seed_default_categories(uid uuid)
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.categories (user_id, name, emoji, color, position)
  select uid, v.name, v.emoji, v.color, v.position
  from (values
    ('Bekerja',   '💼', 'blue',   0),
    ('Belajar',   '📚', 'yellow', 1),
    ('Olahraga',  '🏃', 'red',    2),
    ('Istirahat', '😴', 'brown',  3),
    ('Pribadi',   '🌱', 'green',  4),
    ('Sosial',    '👥', 'purple', 5),
    ('Lainnya',   '📌', 'gray',   6)
  ) as v(name, emoji, color, position)
  where not exists (select 1 from public.categories c where c.user_id = uid);
$$;

-- Hanya dipanggil dari trigger/migrasi, bukan dari client
revoke execute on function public.seed_default_categories(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- MIGRASI dari versi lama: kolom teks `category` -> `category_id`
-- (otomatis dilewati pada instalasi baru)
-- ---------------------------------------------------------------------
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'activities' and column_name = 'category'
  ) then
    perform public.seed_default_categories(p.id) from public.profiles p;

    update public.activities a
       set category_id = c.id
      from public.categories c
     where c.user_id = a.user_id
       and a.category_id is null
       and c.name = case a.category
                      when 'work'     then 'Bekerja'
                      when 'study'    then 'Belajar'
                      when 'exercise' then 'Olahraga'
                      when 'rest'     then 'Istirahat'
                      when 'personal' then 'Pribadi'
                      when 'social'   then 'Sosial'
                      else 'Lainnya'
                    end;

    alter table public.activities drop column category;
  end if;
end $$;

-- ---------------------------------------------------------------------
-- Buat profil (+ kategori bawaan) otomatis setiap ada user baru
-- ---------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  base text;
  candidate text;
begin
  base := regexp_replace(
            lower(coalesce(new.raw_user_meta_data ->> 'username', split_part(new.email, '@', 1), 'user')),
            '[^a-z0-9_]', '', 'g');
  if char_length(base) < 3 then
    base := base || 'user';
  end if;
  base := left(base, 24);
  candidate := base;
  while exists (select 1 from public.profiles where username = candidate) loop
    candidate := base || '_' || substr(md5(random()::text), 1, 4);
  end loop;

  insert into public.profiles (id, username, full_name)
  values (new.id, candidate, nullif(new.raw_user_meta_data ->> 'full_name', ''));

  perform public.seed_default_categories(new.id);
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- GRANT akses Data API (wajib bila opsi "Grant API access to new tables
-- automatically" tidak dicentang saat membuat project). Akses baris tetap
-- dibatasi oleh RLS di bawah.
-- ---------------------------------------------------------------------
grant usage on schema public to anon, authenticated;
grant select on public.profiles, public.categories, public.activities, public.activity_photos
  to anon, authenticated;
grant update on public.profiles to authenticated;
grant insert, update, delete on public.categories, public.activities, public.activity_photos
  to authenticated;
grant execute on function public.is_profile_public(text) to anon, authenticated;

-- Helper: aktivitas (id dalam bentuk teks) di-posting DAN pemiliknya publik?
create or replace function public.is_activity_shared(aid text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.activities a
    join public.profiles p on p.id = a.user_id
    where a.id::text = aid and a.is_posted and p.is_public
  );
$$;
grant execute on function public.is_activity_shared(text) to anon, authenticated;

grant select, insert on public.access_logs to authenticated;

-- ---------------------------------------------------------------------
-- Statistik intensitas untuk grafik di profil.
-- Hanya mengembalikan TOTAL menit per hari per kategori (tanpa judul/detail),
-- dan hanya untuk pemilik atau profil publik.
-- ---------------------------------------------------------------------
create or replace function public.profile_activity_stats(
  p_user uuid,
  p_days integer default 30,
  p_tz   text    default 'Asia/Jakarta'
)
returns table (day date, category_id uuid, name text, emoji text, color text, minutes integer)
language sql
stable
security definer
set search_path = public
as $$
  with bounds as (
    select (now() at time zone p_tz)::date as today,
           least(greatest(coalesce(p_days, 30), 1), 366) as n
  )
  select (a.start_at at time zone p_tz)::date               as day,
         a.category_id,
         c.name,
         c.emoji,
         c.color,
         sum(extract(epoch from (a.end_at - a.start_at)) / 60)::integer as minutes
  from public.activities a
  left join public.categories c on c.id = a.category_id
  cross join bounds b
  where a.user_id = p_user
    and (p_user = auth.uid() or public.is_profile_public(p_user::text))
    and a.status <> 'skipped'
    and (a.start_at at time zone p_tz)::date between b.today - (b.n - 1) and b.today
  group by 1, 2, 3, 4, 5
  order by 1;
$$;
grant execute on function public.profile_activity_stats(uuid, integer, text) to anon, authenticated;

-- ---------------------------------------------------------------------
-- ROW LEVEL SECURITY
-- ---------------------------------------------------------------------
alter table public.profiles        enable row level security;
alter table public.categories      enable row level security;
alter table public.activities      enable row level security;
alter table public.activity_photos enable row level security;
alter table public.access_logs     enable row level security;

drop policy if exists "access_logs: read own" on public.access_logs;
create policy "access_logs: read own" on public.access_logs
  for select to authenticated using (user_id = auth.uid());

drop policy if exists "access_logs: insert own" on public.access_logs;
create policy "access_logs: insert own" on public.access_logs
  for insert to authenticated with check (user_id = auth.uid());

-- Helper: kategori milik user yang sedang login (atau kosong)?
create or replace function public.owns_category(cid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select cid is null
      or exists (select 1 from public.categories c where c.id = cid and c.user_id = auth.uid());
$$;
grant execute on function public.owns_category(uuid) to anon, authenticated;

-- profiles
drop policy if exists "profiles: read own or public" on public.profiles;
create policy "profiles: read own or public" on public.profiles
  for select using (is_public or id = auth.uid());

drop policy if exists "profiles: update own" on public.profiles;
create policy "profiles: update own" on public.profiles
  for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- categories
drop policy if exists "categories: read own or public profile" on public.categories;
create policy "categories: read own or public profile" on public.categories
  for select using (user_id = auth.uid() or public.is_profile_public(user_id::text));

drop policy if exists "categories: insert own" on public.categories;
create policy "categories: insert own" on public.categories
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "categories: update own" on public.categories;
create policy "categories: update own" on public.categories
  for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "categories: delete own" on public.categories;
create policy "categories: delete own" on public.categories
  for delete to authenticated using (user_id = auth.uid());

-- activities
drop policy if exists "activities: read own or public profile" on public.activities;
drop policy if exists "activities: read own or posted" on public.activities;
create policy "activities: read own or posted" on public.activities
  for select using (
    user_id = auth.uid()
    or (is_posted and public.is_profile_public(user_id::text))
  );

drop policy if exists "activities: insert own" on public.activities;
create policy "activities: insert own" on public.activities
  for insert to authenticated
  with check (user_id = auth.uid() and public.owns_category(category_id));

drop policy if exists "activities: update own" on public.activities;
create policy "activities: update own" on public.activities
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and public.owns_category(category_id));

drop policy if exists "activities: delete own" on public.activities;
create policy "activities: delete own" on public.activities
  for delete to authenticated using (user_id = auth.uid());

-- activity_photos
drop policy if exists "photos: read own or public profile" on public.activity_photos;
drop policy if exists "photos: read own or posted" on public.activity_photos;
create policy "photos: read own or posted" on public.activity_photos
  for select using (user_id = auth.uid() or public.is_activity_shared(activity_id::text));

drop policy if exists "photos: insert own" on public.activity_photos;
create policy "photos: insert own" on public.activity_photos
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.activities a where a.id = activity_id and a.user_id = auth.uid())
  );

drop policy if exists "photos: delete own" on public.activity_photos;
create policy "photos: delete own" on public.activity_photos
  for delete to authenticated using (user_id = auth.uid());

-- ---------------------------------------------------------------------
-- STORAGE: bucket privat, akses via signed URL
-- Struktur path: {user_id}/{activity_id}/{uuid}.{ext}
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
-- Foto maks 5 MB & video maks 50 MB dibatasi di aplikasi; batas bucket = 50 MB
values ('activity-photos', 'activity-photos', false, 52428800,
        array['image/jpeg','image/png','image/webp','image/gif','image/heic','image/heif',
              'video/mp4','video/webm','video/quicktime'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- path: {user_id}/{activity_id}/{file} -> foldername[2] = activity_id
drop policy if exists "activity-photos: read own or public" on storage.objects;
drop policy if exists "activity-photos: read own or posted" on storage.objects;
create policy "activity-photos: read own or posted" on storage.objects
  for select using (
    bucket_id = 'activity-photos'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.is_activity_shared((storage.foldername(name))[2])
    )
  );

drop policy if exists "activity-photos: upload own" on storage.objects;
create policy "activity-photos: upload own" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'activity-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "activity-photos: delete own" on storage.objects;
create policy "activity-photos: delete own" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'activity-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );


-- =====================================================================
-- LIKE & KOMENTAR pada postingan (aktivitas yang di-posting)
-- =====================================================================

-- Helper: user yang login boleh melihat aktivitas ini? (pemilik, atau di-posting & profil publik)
create or replace function public.can_view_activity(aid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.activities a
    join public.profiles p on p.id = a.user_id
    where a.id = aid
      and (a.user_id = auth.uid() or (a.is_posted and p.is_public))
  );
$$;
grant execute on function public.can_view_activity(uuid) to anon, authenticated;

-- Helper: pemilik aktivitas = user yang login? (boleh menghapus komentar di postingannya)
create or replace function public.owns_activity(aid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.activities a where a.id = aid and a.user_id = auth.uid());
$$;
grant execute on function public.owns_activity(uuid) to anon, authenticated;

create table if not exists public.post_likes (
  activity_id  uuid not null references public.activities (id) on delete cascade,
  user_id      uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at   timestamptz not null default now(),
  primary key (activity_id, user_id)
);
create index if not exists post_likes_user_idx on public.post_likes (user_id);

create table if not exists public.post_comments (
  id           uuid primary key default gen_random_uuid(),
  activity_id  uuid not null references public.activities (id) on delete cascade,
  user_id      uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body         text not null check (char_length(btrim(body)) between 1 and 1000),
  created_at   timestamptz not null default now()
);
create index if not exists post_comments_activity_idx on public.post_comments (activity_id, created_at);

grant select on public.post_likes, public.post_comments to anon, authenticated;
grant insert, delete on public.post_likes, public.post_comments to authenticated;

alter table public.post_likes    enable row level security;
alter table public.post_comments enable row level security;

drop policy if exists "likes: read visible" on public.post_likes;
create policy "likes: read visible" on public.post_likes
  for select using (public.can_view_activity(activity_id));

drop policy if exists "likes: insert own on visible" on public.post_likes;
create policy "likes: insert own on visible" on public.post_likes
  for insert to authenticated
  with check (user_id = auth.uid() and public.can_view_activity(activity_id));

drop policy if exists "likes: delete own" on public.post_likes;
create policy "likes: delete own" on public.post_likes
  for delete to authenticated using (user_id = auth.uid());

drop policy if exists "comments: read visible" on public.post_comments;
create policy "comments: read visible" on public.post_comments
  for select using (public.can_view_activity(activity_id));

drop policy if exists "comments: insert own on visible" on public.post_comments;
create policy "comments: insert own on visible" on public.post_comments
  for insert to authenticated
  with check (user_id = auth.uid() and public.can_view_activity(activity_id));

drop policy if exists "comments: delete own or on own post" on public.post_comments;
create policy "comments: delete own or on own post" on public.post_comments
  for delete to authenticated
  using (user_id = auth.uid() or public.owns_activity(activity_id));

-- Nama penulis komentar (username, nama, avatar) tetap tampil walaupun profilnya privat,
-- tanpa membuka data profil lainnya.
create or replace function public.comment_authors(p_ids uuid[])
returns table (id uuid, username text, full_name text, avatar_url text)
language sql
stable
security definer
set search_path = public
as $$
  select p.id, p.username, p.full_name, p.avatar_url
  from public.profiles p
  where p.id = any (p_ids)
    and exists (
      select 1 from public.post_comments c
      where c.user_id = p.id and public.can_view_activity(c.activity_id)
    );
$$;
grant execute on function public.comment_authors(uuid[]) to anon, authenticated;
