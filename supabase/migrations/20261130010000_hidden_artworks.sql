-- Hide from site: an artwork the artist keeps in their admin but doesn't show to visitors
-- (e.g. personal pieces, works not ready yet, or sold work they'd rather not display).
-- Unlike Deleted items, nothing is ever removed; "Show on site" brings it straight back.

alter table public.artworks add column if not exists hidden boolean not null default false;

-- Visitors see neither hidden nor binned artworks (nor, through the images policy, their photos).
-- The artist's admins and platform admins still see everything.
drop policy if exists "approved artists' artworks are public" on public.artworks;
create policy "approved artists' artworks are public" on public.artworks
  for select using (
    (
      artworks.deleted_at is null
      and not artworks.hidden
      and exists (
        select 1 from public.artists ar
        where ar.id = artworks.artist_id and ar.approved_at is not null
      )
    )
    or public.is_artist_admin(artworks.artist_id)
    or public.is_platform_admin()
  );
