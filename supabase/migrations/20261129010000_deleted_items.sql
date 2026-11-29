-- Deleted items: deleting an artwork moves it to a bin instead of removing it.
-- It stays restorable until an admin deletes it for good (Delete forever / Clean up / Empty bin).
-- Its slug stays reserved meanwhile (the unique (artist_id, slug) constraint still applies).

alter table public.artworks add column if not exists deleted_at timestamptz;

create index if not exists artworks_in_bin_idx on public.artworks (artist_id, deleted_at)
  where deleted_at is not null;

-- Visitors never see binned artworks (or, through the images policy, their photos).
-- Admins still do, so they can restore them.
drop policy if exists "approved artists' artworks are public" on public.artworks;
create policy "approved artists' artworks are public" on public.artworks
  for select using (
    (
      artworks.deleted_at is null
      and exists (
        select 1 from public.artists ar
        where ar.id = artworks.artist_id and ar.approved_at is not null
      )
    )
    or public.is_artist_admin(artworks.artist_id)
    or public.is_platform_admin()
  );
