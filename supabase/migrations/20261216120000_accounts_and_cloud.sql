-- YUME Phase 4: accounts and cloud saving.
--
-- Tables: profiles, projects, user_assets. Storage buckets: uploads, thumbnails.
-- Every table has Row Level Security: a signed-in user can only reach their own
-- rows and files. Nothing is granted to anonymous visitors.

-- ---------------------------------------------------------------------------
-- Shared helpers
-- ---------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Profiles: one row per account, created automatically on sign-up.
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (char_length(display_name) <= 60),
  plan text not null default 'free' check (plan in ('free')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Users can read their own profile"
  on public.profiles for select to authenticated
  using ((select auth.uid()) = id);

create policy "Users can update their own profile"
  on public.profiles for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- Only the display name is editable from the app; the plan is not.
grant select on public.profiles to authenticated;
grant update (display_name) on public.profiles to authenticated;
grant all on public.profiles to service_role;

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    nullif(left(trim(new.raw_user_meta_data ->> 'display_name'), 60), '')
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Projects: one row per design. "document" is YUME's versioned design format.
-- "updated_at" is set by the database and doubles as the version for
-- optimistic concurrency (saves only apply to the version they started from).
-- ---------------------------------------------------------------------------

create table public.projects (
  id uuid primary key,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 80),
  document jsonb not null check (octet_length(document::text) <= 5242880),
  schema_version integer not null default 1,
  thumbnail_path text,
  is_public boolean not null default false,
  share_slug text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index projects_owner_updated_idx on public.projects (owner_id, updated_at desc);

alter table public.projects enable row level security;

create policy "Users can read their own projects"
  on public.projects for select to authenticated
  using ((select auth.uid()) = owner_id);

create policy "Users can create their own projects"
  on public.projects for insert to authenticated
  with check ((select auth.uid()) = owner_id);

create policy "Users can update their own projects"
  on public.projects for update to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

create policy "Users can delete their own projects"
  on public.projects for delete to authenticated
  using ((select auth.uid()) = owner_id);

-- Sharing (is_public, share_slug) arrives in Phase 5, so it isn't writable yet.
grant select, delete on public.projects to authenticated;
grant insert (id, title, document, schema_version, thumbnail_path, created_at)
  on public.projects to authenticated;
grant update (title, document, schema_version, thumbnail_path)
  on public.projects to authenticated;
grant all on public.projects to service_role;

create trigger projects_set_updated_at
  before update on public.projects
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- User assets: images uploaded to the account's library.
-- The file lives in the "uploads" bucket at "<owner_id>/<id>".
-- ---------------------------------------------------------------------------

create table public.user_assets (
  id uuid primary key,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null default 'image' check (kind in ('image')),
  name text not null check (char_length(name) between 1 and 120),
  mime_type text not null check (mime_type in ('image/png', 'image/jpeg', 'image/webp')),
  width integer not null check (width > 0),
  height integer not null check (height > 0),
  bytes integer not null check (bytes > 0),
  created_at timestamptz not null default now()
);

create index user_assets_owner_created_idx on public.user_assets (owner_id, created_at desc);

alter table public.user_assets enable row level security;

create policy "Users can read their own assets"
  on public.user_assets for select to authenticated
  using ((select auth.uid()) = owner_id);

create policy "Users can add their own assets"
  on public.user_assets for insert to authenticated
  with check ((select auth.uid()) = owner_id);

create policy "Users can delete their own assets"
  on public.user_assets for delete to authenticated
  using ((select auth.uid()) = owner_id);

grant select, delete on public.user_assets to authenticated;
grant insert (id, name, mime_type, width, height, bytes) on public.user_assets to authenticated;
grant all on public.user_assets to service_role;

-- ---------------------------------------------------------------------------
-- Storage: private buckets, one folder per user ("<user id>/...").
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('uploads', 'uploads', false, 10485760, array['image/png', 'image/jpeg', 'image/webp']),
  ('thumbnails', 'thumbnails', false, 1048576, array['image/png']);

create policy "Users can read their own files"
  on storage.objects for select to authenticated
  using (
    bucket_id in ('uploads', 'thumbnails')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Users can add their own files"
  on storage.objects for insert to authenticated
  with check (
    bucket_id in ('uploads', 'thumbnails')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Users can replace their own files"
  on storage.objects for update to authenticated
  using (
    bucket_id in ('uploads', 'thumbnails')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id in ('uploads', 'thumbnails')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Users can delete their own files"
  on storage.objects for delete to authenticated
  using (
    bucket_id in ('uploads', 'thumbnails')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- ---------------------------------------------------------------------------
-- Account deletion. The app removes the user's files through the Storage API
-- first; deleting the auth user then cascades to profiles, projects and assets.
-- ---------------------------------------------------------------------------

create or replace function public.delete_own_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
begin
  if current_user_id is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  delete from auth.users where id = current_user_id;
end;
$$;

revoke all on function public.delete_own_account() from public, anon;
grant execute on function public.delete_own_account() to authenticated;

revoke all on function public.handle_new_user() from public, anon, authenticated;
