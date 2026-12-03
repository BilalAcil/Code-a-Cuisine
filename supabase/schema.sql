-- Code a Cuisine: database schema for Supabase (PostgreSQL).
-- Run this file once in the Supabase dashboard: SQL Editor -> New query -> paste -> Run.
-- It is safe to run again: tables and policies are only created when they do not exist yet.

-- ---------------------------------------------------------------------------
-- Table: recipes
-- One row per generated recipe. The columns are used for lists and filters; the full recipe
-- (ingredients, steps, nutrition) is stored in the jsonb column "data".
-- ---------------------------------------------------------------------------
create table if not exists public.recipes (
  id            uuid primary key default gen_random_uuid(),
  title         text        not null check (char_length(title) between 1 and 200),
  cuisine       text        not null check (cuisine in ('german', 'italian', 'japanese', 'indian', 'gourmet', 'fusion')),
  diet          text        not null check (diet in ('none', 'vegetarian', 'vegan', 'keto')),
  time_category text        not null check (time_category in ('quick', 'medium', 'elaborate')),
  total_minutes integer     not null check (total_minutes > 0),
  likes         integer     not null default 0 check (likes >= 0),
  data          jsonb       not null,
  created_at    timestamptz not null default now()
);

-- Cookbook queries: recipes of one cuisine, newest first or most liked first; most liked overall.
create index if not exists recipes_cuisine_created_idx on public.recipes (cuisine, created_at desc);
create index if not exists recipes_cuisine_likes_idx   on public.recipes (cuisine, likes desc);
create index if not exists recipes_likes_idx           on public.recipes (likes desc);

-- ---------------------------------------------------------------------------
-- Table: quota_usage
-- Counts generated recipes per IP address and day (UTC). The system-wide usage of a day is the sum
-- of "count" for that date. Only n8n (service key) reads and writes this table.
-- ---------------------------------------------------------------------------
create table if not exists public.quota_usage (
  ip         text    not null,
  usage_date date    not null default (now() at time zone 'utc')::date,
  count      integer not null default 0 check (count >= 0),
  primary key (ip, usage_date)
);

create index if not exists quota_usage_date_idx on public.quota_usage (usage_date);

-- ---------------------------------------------------------------------------
-- Row Level Security
-- The service key of n8n bypasses RLS. The anon key (used by the Angular app) may only read recipes.
-- ---------------------------------------------------------------------------
alter table public.recipes     enable row level security;
alter table public.quota_usage enable row level security;

drop policy if exists "Anyone can read recipes" on public.recipes;
create policy "Anyone can read recipes"
  on public.recipes
  for select
  to anon, authenticated
  using (true);

-- No policy on quota_usage: nobody except the service key can access it.
revoke all on public.quota_usage from anon, authenticated;
revoke insert, update, delete on public.recipes from anon, authenticated;

-- New Supabase projects do not give the anon role read access automatically, so grant it here.
-- The policy above then limits which rows can be read (all of them).
grant select on public.recipes to anon, authenticated;

-- n8n uses the service key (role service_role). It skips Row Level Security, but it still needs the
-- table privileges, which new projects do not grant automatically.
grant select, insert, update, delete on public.recipes, public.quota_usage to service_role;

-- ---------------------------------------------------------------------------
-- Function: change_likes
-- The only way for the app to write: add or take back one heart of a recipe. It cannot change
-- anything else and cannot push the counter below 0.
-- ---------------------------------------------------------------------------
create or replace function public.change_likes(recipe_id uuid, delta integer)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  new_likes integer;
begin
  if delta not in (-1, 1) then
    raise exception 'delta must be -1 or 1';
  end if;

  update public.recipes
     set likes = greatest(likes + delta, 0)
   where id = recipe_id
  returning likes into new_likes;

  return new_likes;
end;
$$;

revoke all on function public.change_likes(uuid, integer) from public;
grant execute on function public.change_likes(uuid, integer) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Function: increment_quota
-- Adds one generation for an IP address and today's date (UTC) in a single step, so two requests at
-- the same time cannot overwrite each other. Only n8n (service key) may call it.
-- ---------------------------------------------------------------------------
create or replace function public.increment_quota(p_ip text)
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.quota_usage (ip, usage_date, count)
  values (p_ip, (now() at time zone 'utc')::date, 1)
  on conflict (ip, usage_date) do update set count = public.quota_usage.count + 1;
$$;

revoke all on function public.increment_quota(text) from public, anon, authenticated;
grant execute on function public.increment_quota(text) to service_role;
