-- Politika360 accounts: profiles, saved items and preferences, each readable and writable only by its owner.
-- Run once in the Supabase SQL editor (or `supabase db push`). Safe to re-run.
--
-- Sign-in is username + password. Supabase Auth is email-based, so the site maps a username to a synthetic address
-- <username>@users.politika360.invalid (".invalid" can never receive mail). Turn OFF "Confirm email" in
-- Authentication -> Sign In / Providers -> Email, or nobody can finish signing up. Passwords are handled only by
-- Supabase Auth; nothing here stores them.

-- ---------- profiles ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9_.-]{3,20}$'),
  -- Optional real address the user gave for account recovery. Only the owner can read it.
  recovery_email text check (recovery_email is null or recovery_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  created_at timestamptz not null default now()
);

-- A profile is created with the account, from the username the site passes as sign-up metadata.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, username, recovery_email)
  values (
    new.id,
    lower(coalesce(new.raw_user_meta_data ->> 'username', split_part(new.email, '@', 1))),
    nullif(trim(new.raw_user_meta_data ->> 'recovery_email'), '')
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- saved items: terms and stories ----------
create table if not exists public.saved_items (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('term', 'story')),
  item_id text not null check (char_length(item_id) between 1 and 200),
  label text not null check (char_length(label) <= 300),
  saved_at timestamptz not null default now(),
  primary key (user_id, kind, item_id)
);

-- ---------- preferences: outlets, authors, categories, topics ----------
create table if not exists public.preferences (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  outlets text[] not null default '{}' check (cardinality(outlets) <= 100),
  authors text[] not null default '{}' check (cardinality(authors) <= 200),
  categories text[] not null default '{}' check (categories <@ array['Magyarország', 'EU', 'Világ']::text[]),
  topics text[] not null default '{}' check (cardinality(topics) <= 200),
  updated_at timestamptz not null default now()
);

-- ---------- Row Level Security: every row belongs to auth.uid() ----------
alter table public.profiles enable row level security;
alter table public.saved_items enable row level security;
alter table public.preferences enable row level security;

drop policy if exists "profiles: read own" on public.profiles;
create policy "profiles: read own" on public.profiles for select to authenticated using ((select auth.uid()) = id);
drop policy if exists "profiles: update own" on public.profiles;
create policy "profiles: update own" on public.profiles for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
-- No insert or delete policy: profiles are created by the trigger and removed with the account.

drop policy if exists "saved_items: own rows" on public.saved_items;
create policy "saved_items: own rows" on public.saved_items for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "preferences: own row" on public.preferences;
create policy "preferences: own row" on public.preferences for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- The username cannot be changed after sign-up (it is the login): only recovery_email is updatable.
revoke update on public.profiles from authenticated, anon;
grant update (recovery_email) on public.profiles to authenticated;
grant select on public.profiles to authenticated;
grant select, insert, update, delete on public.saved_items, public.preferences to authenticated;
revoke all on public.profiles, public.saved_items, public.preferences from anon;
-- handle_new_user only runs as the auth.users trigger; nobody may call it through the API (/rest/v1/rpc).
revoke execute on function public.handle_new_user() from public, anon, authenticated;
