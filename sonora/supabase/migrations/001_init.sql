-- SONORA Blueprint 2.1 — Mục 10: Dữ liệu
-- Chạy migration này trong Supabase Dashboard (SQL Editor) hoặc `supabase db push`.
-- Khóa chính UUID, khóa ngoại + unique đầy đủ, chỉ mục cho (owner_id, created_at) và tìm kiếm không dấu.

create extension if not exists "pgcrypto";
create extension if not exists "unaccent";
create extension if not exists "pg_trgm";

-- unaccent() mặc định là STABLE, không dùng trực tiếp trong index được (lỗi 42P17).
-- Bọc lại thành IMMUTABLE (cách chuẩn của Supabase/Postgres) để tạo index tìm kiếm không dấu.
create or replace function public.immutable_unaccent(text)
returns text
language sql immutable parallel safe strict
as $$ select public.unaccent('public.unaccent', $1) $$;

-- profiles / user_roles -------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  handle text unique not null,
  display_name text not null default '',
  created_at timestamptz not null default now()
);

create table public.user_roles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  role text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now()
);

-- artists / albums ------------------------------------------------------------
create table public.artists (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  slug text not null,
  created_at timestamptz not null default now(),
  unique (owner_id, slug)
);

create table public.albums (
  id uuid primary key default gen_random_uuid(),
  artist_id uuid not null references public.artists (id) on delete cascade,
  title text not null,
  cover_key text,
  created_at timestamptz not null default now()
);

-- tracks ----------------------------------------------------------------------
create table public.tracks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  artist_id uuid references public.artists (id) on delete set null,
  album_id uuid references public.albums (id) on delete set null,
  title text not null,
  kind text not null default 'song' check (kind in ('song', 'beat', 'demo')),
  duration_ms integer,
  bpm integer check (bpm is null or (bpm >= 30 and bpm <= 240)),
  genre text not null default '',
  visibility text not null default 'private' check (visibility in ('private', 'unlisted', 'public')),
  status text not null default 'draft' check (status in ('draft', 'uploaded', 'validating', 'processing', 'ready', 'failed')),
  allow_download boolean not null default false,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index tracks_owner_created_idx on public.tracks (owner_id, created_at desc);
create index tracks_search_idx on public.tracks using gin (public.immutable_unaccent(title) gin_trgm_ops);
-- MVP: chỉ private/unlisted (mục 10). Mở public sau khi rõ pháp lý (mục 13).
alter table public.tracks add constraint mvp_visibility check (visibility in ('private', 'unlisted'));

-- audio_assets ----------------------------------------------------------------
create table public.audio_assets (
  id uuid primary key default gen_random_uuid(),
  track_id uuid not null references public.tracks (id) on delete cascade,
  kind text not null check (kind in ('master', 'stream')),
  codec text not null,
  bitrate text,
  bit_depth integer,
  sample_rate integer,
  storage_key text not null unique,
  size_bytes bigint not null default 0,
  sha256 text,
  created_at timestamptz not null default now()
);
create index audio_assets_track_idx on public.audio_assets (track_id);

-- uploads ---------------------------------------------------------------------
create table public.uploads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  track_id uuid references public.tracks (id) on delete set null,
  storage_key text not null,
  status text not null default 'uploaded' check (status in ('uploaded', 'validating', 'processing', 'ready', 'failed')),
  error text,
  attempts integer not null default 0,
  created_at timestamptz not null default now()
);
create index uploads_user_idx on public.uploads (user_id, created_at desc);

-- rights_declarations ---------------------------------------------------------
create table public.rights_declarations (
  id uuid primary key default gen_random_uuid(),
  track_id uuid not null references public.tracks (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  rights_type text not null,
  evidence text,
  terms_version text not null,
  created_at timestamptz not null default now()
);

-- share_links -----------------------------------------------------------------
create table public.share_links (
  id uuid primary key default gen_random_uuid(),
  track_id uuid not null references public.tracks (id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);
create index share_links_track_idx on public.share_links (track_id);

-- playlists / playlist_tracks -------------------------------------------------
create table public.playlists (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  visibility text not null default 'private' check (visibility in ('private', 'unlisted')),
  created_at timestamptz not null default now()
);

create table public.playlist_tracks (
  playlist_id uuid not null references public.playlists (id) on delete cascade,
  track_id uuid not null references public.tracks (id) on delete cascade,
  position integer not null default 0,
  primary key (playlist_id, track_id)
);

-- favorites / listening_history ----------------------------------------------
create table public.favorites (
  user_id uuid not null references auth.users (id) on delete cascade,
  track_id uuid not null references public.tracks (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, track_id)
);

create table public.listening_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  track_id uuid not null references public.tracks (id) on delete cascade,
  played_at timestamptz not null default now(),
  progress_seconds integer not null default 0,
  quality text not null default 'high'
);
create index history_user_played_idx on public.listening_history (user_id, played_at desc);

-- downloads (1.0) -------------------------------------------------------------
create table public.downloads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  device_id text not null,
  audio_asset_id uuid not null references public.audio_assets (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'ready', 'failed')),
  created_at timestamptz not null default now()
);

-- reports / consents / audit_logs --------------------------------------------
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  track_id uuid not null references public.tracks (id) on delete cascade,
  reporter_id uuid references auth.users (id) on delete set null,
  reason text not null,
  status text not null default 'received' check (status in ('received', 'actioned', 'dismissed')),
  created_at timestamptz not null default now()
);

create table public.consents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  purpose text not null,
  terms_version text not null,
  created_at timestamptz not null default now()
);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid references auth.users (id) on delete set null,
  action text not null,
  target_type text,
  target_id uuid,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- RLS (mục 10 + 12) -----------------------------------------------------------
alter table public.tracks enable row level security;
alter table public.audio_assets enable row level security;  -- không policy: chỉ server đọc
alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.artists enable row level security;
alter table public.albums enable row level security;
alter table public.uploads enable row level security;
alter table public.rights_declarations enable row level security;
alter table public.share_links enable row level security;
alter table public.playlists enable row level security;
alter table public.playlist_tracks enable row level security;
alter table public.favorites enable row level security;
alter table public.listening_history enable row level security;
alter table public.downloads enable row level security;
alter table public.reports enable row level security;
alter table public.consents enable row level security;
alter table public.audit_logs enable row level security;

create policy tracks_read on public.tracks for select using (
  owner_id = (select auth.uid())
  or (visibility = 'public' and status = 'ready' and deleted_at is null));
create policy tracks_insert on public.tracks for insert to authenticated with check (
  owner_id = (select auth.uid()) and exists (select 1 from public.artists a
    where a.id = artist_id and a.owner_id = (select auth.uid())));
create policy tracks_update on public.tracks for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy tracks_delete on public.tracks for delete to authenticated
  using (owner_id = (select auth.uid()));

-- Mặc định: status 'draft', visibility 'private'. User không tự đổi status, owner_id.
revoke insert, update on public.tracks from anon, authenticated;
grant insert (owner_id, artist_id, title, kind, genre) on public.tracks to authenticated;
grant update (title, genre, bpm, visibility, allow_download) on public.tracks to authenticated;

create policy profiles_read on public.profiles for select using (id = (select auth.uid()));
create policy profiles_update on public.profiles for update to authenticated using (id = (select auth.uid()));
create policy artists_all on public.artists for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy uploads_all on public.uploads for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy playlists_all on public.playlists for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy playlist_tracks_all on public.playlist_tracks for all to authenticated
  using (exists (select 1 from public.playlists p where p.id = playlist_id and p.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.playlists p where p.id = playlist_id and p.owner_id = (select auth.uid())));
create policy favorites_all on public.favorites for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy history_all on public.listening_history for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy downloads_all on public.downloads for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy reports_insert on public.reports for insert to authenticated with check (true);
create policy reports_read on public.reports for select to authenticated using (reporter_id = (select auth.uid()));
create policy consents_all on public.consents for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
-- share_links, audio_assets, rights_declarations, audit_logs, user_roles: chỉ server (service_role) đọc/ghi.

-- Trigger updated_at ----------------------------------------------------------
create or replace function public.touch_updated_at() returns trigger as $$
begin new.updated_at = now(); return new; end; $$ language plpgsql;
create trigger tracks_touch before update on public.tracks
  for each row execute function public.touch_updated_at();
