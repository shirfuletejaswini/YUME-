-- YUME Phase 5: share links and portfolios.
--
-- A design can have a read-only share link ("is_public" + "share_slug") and
-- can be shown on its owner's portfolio ("in_portfolio"), which needs the link
-- to be on. Visitors never read the tables directly: they go through the two
-- functions below, which return only what a shared page needs. Storage files
-- become readable only while the design using them is shared.

-- ---------------------------------------------------------------------------
-- Profiles: a public username for the portfolio address (/u/<username>).
-- ---------------------------------------------------------------------------

alter table public.profiles
  add column username text unique
    check (username ~ '^[a-z0-9_]{3,30}$');

grant update (display_name, username) on public.profiles to authenticated;

-- ---------------------------------------------------------------------------
-- Projects: sharing switches.
-- ---------------------------------------------------------------------------

alter table public.projects
  add column in_portfolio boolean not null default false,
  add constraint projects_share_slug_format
    check (share_slug ~ '^[A-Za-z0-9]{12,32}$'),
  add constraint projects_portfolio_needs_link
    check (not in_portfolio or is_public),
  add constraint projects_link_needs_slug
    check (not is_public or share_slug is not null);

grant update (is_public, share_slug, in_portfolio)
  on public.projects to authenticated;

create index projects_portfolio_idx
  on public.projects (owner_id, updated_at desc)
  where in_portfolio;

-- Turning sharing on or off is not an edit: only title and document changes
-- move "updated_at", which the editor uses to detect conflicting saves.
drop trigger projects_set_updated_at on public.projects;

create trigger projects_set_updated_at
  before update on public.projects
  for each row
  when (
    old.title is distinct from new.title
    or old.document is distinct from new.document
  )
  execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Public reads.
-- ---------------------------------------------------------------------------

-- One shared design by its link. Returns nothing when the link is off.
create or replace function public.get_shared_design(slug text)
returns table (
  id uuid,
  owner_id uuid,
  title text,
  document jsonb,
  updated_at timestamptz,
  owner_name text,
  owner_username text,
  in_portfolio boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.owner_id, p.title, p.document, p.updated_at,
         pr.display_name, pr.username, p.in_portfolio
  from public.projects p
  left join public.profiles pr on pr.id = p.owner_id
  where p.share_slug = get_shared_design.slug
    and p.is_public;
$$;

-- A portfolio: the owner's name and the designs they chose to show.
create or replace function public.get_portfolio(username text)
returns table (
  owner_name text,
  owner_username text,
  title text,
  share_slug text,
  thumbnail_path text,
  updated_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select pr.display_name, pr.username, p.title, p.share_slug,
         p.thumbnail_path, p.updated_at
  from public.profiles pr
  left join public.projects p
    on p.owner_id = pr.id and p.in_portfolio
  where pr.username = lower(get_portfolio.username)
  order by p.updated_at desc nulls last
  limit 200;
$$;

-- Whether a stored file belongs to a design that is shared right now:
-- its thumbnail, or an image the design's document refers to.
create or replace function public.is_shared_file(bucket text, path text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case bucket
    when 'thumbnails' then exists (
      select 1 from public.projects p
      where p.is_public and p.thumbnail_path = path
    )
    when 'uploads' then exists (
      select 1 from public.projects p
      where p.is_public
        and p.owner_id::text = split_part(path, '/', 1)
        and strpos(p.document::text, 'yume-image:' || split_part(path, '/', 2)) > 0
    )
    else false
  end;
$$;

revoke all on function public.get_shared_design(text) from public;
revoke all on function public.get_portfolio(text) from public;
revoke all on function public.is_shared_file(text, text) from public;
grant execute on function public.get_shared_design(text) to anon, authenticated;
grant execute on function public.get_portfolio(text) to anon, authenticated;
grant execute on function public.is_shared_file(text, text) to anon, authenticated;

create policy "Anyone can read files of shared designs"
  on storage.objects for select to anon, authenticated
  using (
    bucket_id in ('uploads', 'thumbnails')
    and public.is_shared_file(bucket_id, name)
  );
