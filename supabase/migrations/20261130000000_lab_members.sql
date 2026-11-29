-- Lab members: parents who joined the shared Lab at /lab (view and open only).
-- Anyone can join; access depends on having a row here, not on having a login.
-- Logins are created by the server (service role), so public sign-ups stay off in Supabase Auth.
-- Children never get accounts; they use a parent's sign-in.

create table if not exists public.lab_members (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null unique references auth.users (id) on delete cascade,
  name             text not null check (char_length(name) between 2 and 100),
  email            text not null check (char_length(email) <= 200),
  child_age_ranges text[] not null default '{}'
    check (child_age_ranges <@ array['under-5', '5-7', '8-10', '11-13', '14+']::text[]),
  city             text check (char_length(city) <= 100),
  created_at       timestamptz not null default now(),
  last_seen_at     timestamptz
);

create index if not exists lab_members_email_idx on public.lab_members (lower(email));

alter table public.lab_members enable row level security;

-- Writes go through the server's service-role client only.
drop policy if exists "platform admins read lab members" on public.lab_members;
create policy "platform admins read lab members" on public.lab_members
  for select to authenticated using (public.is_platform_admin());

drop policy if exists "members read their own row" on public.lab_members;
create policy "members read their own row" on public.lab_members
  for select to authenticated using (user_id = auth.uid());
