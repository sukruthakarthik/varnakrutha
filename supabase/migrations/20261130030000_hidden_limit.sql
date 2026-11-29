-- Artists can keep at most 10 works hidden from the site (MAX_HIDDEN_ARTWORKS in src/lib/constants.ts),
-- so Varnakrutha isn't used as private storage. The site checks this too; this trigger also stops anyone
-- updating the table directly. Platform admins and the server's service role have no limit.
-- Works in Deleted items don't count. Safe to run again.

create or replace function public.enforce_hidden_artwork_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.hidden
     and not coalesce(old.hidden, false)
     and auth.uid() is not null
     and not public.is_platform_admin()
     and (
       select count(*) from public.artworks a
       where a.artist_id = new.artist_id
         and a.hidden
         and a.deleted_at is null
         and a.id <> new.id
     ) >= 10
  then
    raise exception 'You can keep up to 10 works hidden. Show or delete one to hide another.'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

drop trigger if exists artworks_hidden_limit on public.artworks;
create trigger artworks_hidden_limit
  before update of hidden on public.artworks
  for each row execute function public.enforce_hidden_artwork_limit();
