-- Artist portfolios: each artist chooses a cover painting for the top of their page, and artist
-- addresses lose their hyphens (/artists/dhyan-k-shetty → /artists/dhyankshetty). Old addresses redirect.
-- The Varnakrutha home page no longer belongs to one artist, so artists.hero_layout is no longer used
-- (left in place; safe to drop later).

-- ─── Cover painting ─────────────────────────────────────────────────
alter table public.artists
  add column if not exists cover_artwork_id uuid references public.artworks (id) on delete set null;

-- Profile edits are written column by column (see 20261008060000_artist_hero_layout.sql).
grant update (cover_artwork_id) on public.artists to authenticated;

-- ─── Addresses without hyphens ──────────────────────────────────────
create table if not exists public.artist_slug_redirects (
  old_slug  text primary key,
  artist_id uuid not null references public.artists (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.artist_slug_redirects enable row level security;

-- Visitors follow old links, so the redirects are public. Only the server's service role writes them.
drop policy if exists "slug redirects are public" on public.artist_slug_redirects;
create policy "slug redirects are public" on public.artist_slug_redirects for select using (true);

-- Rename every artist whose slug has a hyphen, unless the new slug is already taken (then they keep theirs).
with renames as (
  select a.id, a.slug as old_slug, replace(a.slug, '-', '') as new_slug
  from public.artists a
  where a.slug like '%-%'
    and not exists (select 1 from public.artists b where b.slug = replace(a.slug, '-', ''))
),
saved as (
  insert into public.artist_slug_redirects (old_slug, artist_id)
  select old_slug, id from renames
  on conflict (old_slug) do nothing
)
update public.artists a
set slug = r.new_slug
from renames r
where a.id = r.id;

-- ─── Storage: photos uploaded before the rename stay in the old folder ─
-- Their saved links keep working. Let the artist's admins still delete them from the old folder.
drop policy if exists "admins delete from own artist folder" on storage.objects;
create policy "admins delete from own artist folder" on storage.objects
  for delete to authenticated using (
    bucket_id = 'artworks'
    and exists (
      select 1 from public.artists ar
      where public.is_artist_admin(ar.id)
        and (
          ar.slug = (storage.foldername(objects.name))[1]
          or exists (
            select 1 from public.artist_slug_redirects r
            where r.artist_id = ar.id and r.old_slug = (storage.foldername(objects.name))[1]
          )
        )
    )
  );
